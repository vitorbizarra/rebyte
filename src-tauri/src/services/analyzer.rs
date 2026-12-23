//! Read-only scan of what fills a folder. The whole tree stays here and the UI
//! asks for the few levels it draws.
//!
//! Sizes are file lengths, so compressed files count at full size and a file with
//! several hard links counts once per link. Files that exist only in the cloud
//! take no space here and count as zero.

use std::{
    fs, io,
    path::{Path, PathBuf},
    sync::{
        Arc, Condvar, Mutex, MutexGuard, PoisonError,
        atomic::{AtomicBool, Ordering},
    },
    thread,
    time::Duration,
};

use crate::{
    errors::{AppError, AppResult},
    models::{FolderCrumb, FolderView, ItemKind, ScanProgress, ScanReport, StorageItem},
};

const MAX_WORKERS: usize = 8;
const PROGRESS_EVERY: Duration = Duration::from_millis(100);

/// Each folder remembers its largest files by name, plus every big one. The rest
/// are only counted, which keeps the tree of a full drive small.
const ALWAYS_NAMED: usize = 10;
const BIG_FILE: u64 = 1024 * 1024;

/// What one view sends to the UI.
const MAX_ROWS: usize = 200;
const NESTED_LEVELS: usize = 2;
/// Nested items smaller than this fraction of the open folder are too thin to draw.
const NESTED_MIN_FRACTION: u64 = 500;

/// Holds the last finished scan and the switch that stops the running one.
#[derive(Default)]
pub struct Analyzer {
    cancel: Mutex<Arc<AtomicBool>>,
    tree: Mutex<Option<Arc<Tree>>>,
}

impl Analyzer {
    /// Replaces the previous result only on success. Stops any scan still running.
    pub fn scan(&self, path: &str, on_progress: impl Fn(ScanProgress)) -> AppResult<ScanReport> {
        let cancel = Arc::new(AtomicBool::new(false));
        std::mem::replace(&mut *lock(&self.cancel), Arc::clone(&cancel))
            .store(true, Ordering::Relaxed);

        let tree = Arc::new(Tree::scan(&parse_root(path)?, &cancel, on_progress)?);
        let report = ScanReport {
            unreadable_folders: tree.dirs.iter().filter(|dir| dir.unreadable).count(),
            folder: tree.view(0)?,
        };
        *lock(&self.tree) = Some(tree);
        Ok(report)
    }

    pub fn cancel(&self) {
        lock(&self.cancel).store(true, Ordering::Relaxed);
    }

    pub fn folder(&self, id: usize) -> AppResult<FolderView> {
        let tree = lock(&self.tree).clone();
        tree.ok_or_else(|| AppError::Internal("nothing has been scanned".into()))?
            .view(id)
    }
}

/// The data behind these locks is valid between any two statements.
fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

fn parse_root(path: &str) -> AppResult<PathBuf> {
    // Explorer's "Copy as path" adds quotes.
    let root = PathBuf::from(path.trim().trim_matches('"'));
    if root.is_absolute() {
        Ok(root)
    } else {
        Err(AppError::InvalidPath)
    }
}

struct File {
    name: Box<str>,
    size: u64,
}

#[derive(Default)]
struct Dir {
    name: Box<str>,
    parent: Option<usize>,
    children: Vec<usize>,
    named_files: Vec<File>,
    /// Files counted but not named.
    unnamed_count: u64,
    unnamed_size: u64,
    /// These three include everything below once the scan has finished.
    size: u64,
    files: u64,
    folders: u64,
    /// Its contents could not be listed, fully or at all.
    unreadable: bool,
}

struct Tree {
    root: PathBuf,
    /// The root is first, and every folder comes after its parent.
    dirs: Vec<Dir>,
}

struct ScanState {
    dirs: Vec<Dir>,
    todo: Vec<(usize, PathBuf)>,
    busy: usize,
    files: u64,
    bytes: u64,
}

impl Tree {
    fn scan(
        root: &Path,
        cancel: &AtomicBool,
        on_progress: impl Fn(ScanProgress),
    ) -> AppResult<Self> {
        // Inside the tree an unreadable folder is only marked. The root has to open.
        fs::read_dir(root)
            .map_err(|e| AppError::io(format!("Could not open {}", root.display()), e))?;

        let state = Mutex::new(ScanState {
            dirs: vec![Dir {
                name: root.display().to_string().into(),
                ..Dir::default()
            }],
            todo: vec![(0, root.to_owned())],
            busy: 0,
            files: 0,
            bytes: 0,
        });
        let changed = Condvar::new();
        let workers = thread::available_parallelism().map_or(2, |n| n.get().min(MAX_WORKERS));

        thread::scope(|scope| {
            let handles: Vec<_> = (0..workers)
                .map(|_| scope.spawn(|| work(&state, &changed, cancel)))
                .collect();
            while handles.iter().any(|handle| !handle.is_finished()) {
                thread::sleep(PROGRESS_EVERY);
                let progress = {
                    let state = lock(&state);
                    ScanProgress {
                        files: state.files,
                        folders: state.dirs.len(),
                        bytes: state.bytes,
                        path: state
                            .todo
                            .last()
                            .map(|(_, path)| path.display().to_string()),
                    }
                };
                on_progress(progress);
            }
        });

        if cancel.load(Ordering::Relaxed) {
            return Err(AppError::Cancelled);
        }
        let mut dirs = state
            .into_inner()
            .unwrap_or_else(PoisonError::into_inner)
            .dirs;
        // Children come after their parents, so one backwards pass adds everything up.
        for id in (1..dirs.len()).rev() {
            let (size, files, folders) = (dirs[id].size, dirs[id].files, dirs[id].folders);
            if let Some(parent) = dirs[id].parent {
                let parent = &mut dirs[parent];
                parent.size += size;
                parent.files += files;
                parent.folders += folders + 1;
            }
        }
        Ok(Self {
            root: root.to_owned(),
            dirs,
        })
    }

    fn view(&self, id: usize) -> AppResult<FolderView> {
        let dir = self
            .dirs
            .get(id)
            .ok_or_else(|| AppError::Internal(format!("folder {id} is not in this scan")))?;

        let mut ancestors = Vec::new();
        let mut next = Some(id);
        while let Some(current) = next {
            ancestors.push(FolderCrumb {
                id: current,
                name: self.dirs[current].name.to_string(),
            });
            next = self.dirs[current].parent;
        }
        ancestors.reverse();

        let mut path = self.root.clone();
        path.extend(ancestors.iter().skip(1).map(|crumb| &crumb.name));

        Ok(FolderView {
            id,
            path: path.display().to_string(),
            ancestors,
            size_bytes: dir.size,
            files: dir.files,
            folders: dir.folders,
            unreadable: dir.unreadable,
            items: self.items(dir, 0, dir.size / NESTED_MIN_FRACTION, NESTED_LEVELS),
        })
    }

    /// Largest first, with whatever is too small or too many summed up at the end.
    fn items(
        &self,
        dir: &Dir,
        min_size: u64,
        nested_min_size: u64,
        levels: usize,
    ) -> Vec<StorageItem> {
        let mut items: Vec<StorageItem> = dir
            .children
            .iter()
            .map(|&id| {
                let child = &self.dirs[id];
                StorageItem {
                    id: Some(id),
                    kind: ItemKind::Folder,
                    name: child.name.to_string(),
                    size_bytes: child.size,
                    count: child.files,
                    unreadable: child.unreadable,
                    children: Vec::new(),
                }
            })
            .chain(dir.named_files.iter().map(|file| StorageItem {
                id: None,
                kind: ItemKind::File,
                name: file.name.to_string(),
                size_bytes: file.size,
                count: 1,
                unreadable: false,
                children: Vec::new(),
            }))
            .collect();
        items.sort_by(|a, b| b.size_bytes.cmp(&a.size_bytes).then(a.name.cmp(&b.name)));

        let shown = items
            .partition_point(|item| item.size_bytes >= min_size)
            .min(MAX_ROWS);
        let hidden = items.split_off(shown);
        let other_count = hidden.len() as u64 + dir.unnamed_count;
        let other_size = hidden.iter().map(|i| i.size_bytes).sum::<u64>() + dir.unnamed_size;

        if levels > 0 {
            for item in &mut items {
                if let Some(id) = item.id.filter(|_| item.size_bytes >= nested_min_size) {
                    item.children =
                        self.items(&self.dirs[id], nested_min_size, nested_min_size, levels - 1);
                }
            }
        }
        if other_count > 0 {
            items.push(StorageItem {
                id: None,
                kind: ItemKind::Other,
                name: String::new(),
                size_bytes: other_size,
                count: other_count,
                unreadable: false,
                children: Vec::new(),
            });
        }
        items
    }
}

fn work(state: &Mutex<ScanState>, changed: &Condvar, cancel: &AtomicBool) {
    let mut guard = lock(state);
    loop {
        if cancel.load(Ordering::Relaxed) {
            break;
        }
        let Some((id, path)) = guard.todo.pop() else {
            if guard.busy == 0 {
                break;
            }
            guard = changed.wait(guard).unwrap_or_else(PoisonError::into_inner);
            continue;
        };
        guard.busy += 1;
        drop(guard);

        let listing = list(&path);

        guard = lock(state);
        let ScanState {
            dirs,
            todo,
            busy,
            files,
            bytes,
        } = &mut *guard;
        *busy -= 1;
        *files += listing.dir.files;
        *bytes += listing.dir.size;
        let first_child = dirs.len();
        for (offset, name) in listing.folders.into_iter().enumerate() {
            todo.push((first_child + offset, path.join(&*name)));
            dirs.push(Dir {
                name,
                parent: Some(id),
                ..Dir::default()
            });
        }
        dirs[id] = Dir {
            name: std::mem::take(&mut dirs[id].name),
            parent: dirs[id].parent,
            children: (first_child..dirs.len()).collect(),
            ..listing.dir
        };
        changed.notify_all();
    }
    // Wake the others so they see the same reason to stop.
    changed.notify_all();
}

struct Listing {
    dir: Dir,
    folders: Vec<Box<str>>,
}

fn list(path: &Path) -> Listing {
    let mut dir = Dir::default();
    let mut folders = Vec::new();
    let mut files = Vec::new();
    match fs::read_dir(path) {
        Ok(entries) => {
            for entry in entries {
                if read_entry(entry, &mut folders, &mut files).is_err() {
                    dir.unreadable = true;
                }
            }
        }
        // Deleted since its parent was listed.
        Err(e) if e.kind() == io::ErrorKind::NotFound => {}
        Err(_) => dir.unreadable = true,
    }

    files.sort_unstable_by_key(|file: &File| std::cmp::Reverse(file.size));
    dir.files = files.len() as u64;
    dir.size = files.iter().map(|file| file.size).sum();
    let named = files
        .partition_point(|file| file.size >= BIG_FILE)
        .max(ALWAYS_NAMED)
        .min(files.len());
    dir.unnamed_count = (files.len() - named) as u64;
    dir.unnamed_size = files[named..].iter().map(|file| file.size).sum();
    files.truncate(named);
    files.shrink_to_fit();
    dir.named_files = files;
    Listing { dir, folders }
}

fn read_entry(
    entry: io::Result<fs::DirEntry>,
    folders: &mut Vec<Box<str>>,
    files: &mut Vec<File>,
) -> io::Result<()> {
    let entry = entry?;
    let kind = entry.file_type()?;
    // Also true for junctions. Following either would count its target twice.
    if kind.is_symlink() {
        return Ok(());
    }
    let name = entry.file_name().to_string_lossy().into();
    if kind.is_dir() {
        folders.push(name);
    } else {
        // On Windows this comes with the listing and does not open the file.
        let size = local_size(&entry.metadata()?);
        files.push(File { name, size });
    }
    Ok(())
}

#[cfg(windows)]
fn local_size(metadata: &fs::Metadata) -> u64 {
    use std::os::windows::fs::MetadataExt;
    const OFFLINE: u32 = 0x1000;
    const RECALL_ON_DATA_ACCESS: u32 = 0x40_0000;
    if metadata.file_attributes() & (OFFLINE | RECALL_ON_DATA_ACCESS) == 0 {
        metadata.len()
    } else {
        0
    }
}

#[cfg(not(windows))]
fn local_size(metadata: &fs::Metadata) -> u64 {
    metadata.len()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A folder in the system's temporary folder, removed at the end of the test.
    struct TempTree(PathBuf);

    impl TempTree {
        fn new(name: &str, files: &[(&str, usize)]) -> Self {
            let root =
                std::env::temp_dir().join(format!("rebyte-test-{}-{name}", std::process::id()));
            for (path, size) in files {
                let path = root.join(path);
                fs::create_dir_all(path.parent().unwrap()).unwrap();
                fs::write(path, vec![0; *size]).unwrap();
            }
            Self(root)
        }

        fn path(&self) -> &str {
            self.0.to_str().unwrap()
        }
    }

    impl Drop for TempTree {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn adds_up_sizes_and_opens_folders() {
        let temp = TempTree::new("sizes", &[("a/b/deep", 700), ("a/top", 200), ("file", 100)]);
        let analyzer = Analyzer::default();
        let report = analyzer.scan(temp.path(), |_| {}).unwrap();

        assert_eq!(report.unreadable_folders, 0);
        let root = report.folder;
        assert_eq!((root.size_bytes, root.files, root.folders), (1000, 3, 2));
        let names: Vec<_> = root
            .items
            .iter()
            .map(|i| (&*i.name, i.size_bytes))
            .collect();
        assert_eq!(names, [("a", 900), ("file", 100)]);
        assert_eq!(root.items[0].children[0].name, "b");
        assert_eq!(root.items[0].children[0].children[0].name, "deep");

        let a = analyzer.folder(root.items[0].id.unwrap()).unwrap();
        assert_eq!(a.path, temp.0.join("a").display().to_string());
        assert_eq!((a.size_bytes, a.ancestors.len()), (900, 2));
        assert!(analyzer.folder(99).is_err());
    }

    #[test]
    fn groups_small_files_without_losing_bytes() {
        let names: Vec<_> = (0..25).map(|i| format!("f{i}")).collect();
        let files: Vec<_> = names.iter().map(|name| (&**name, 10)).collect();
        let temp = TempTree::new("groups", &files);
        let root = Analyzer::default()
            .scan(temp.path(), |_| {})
            .unwrap()
            .folder;

        assert_eq!(root.items.len(), ALWAYS_NAMED + 1);
        let other = root.items.last().unwrap();
        assert_eq!(
            (other.kind, other.count, other.size_bytes),
            (ItemKind::Other, 15, 150)
        );
        assert_eq!(
            root.items.iter().map(|i| i.size_bytes).sum::<u64>(),
            root.size_bytes
        );
    }

    #[cfg(windows)]
    #[test]
    fn does_not_follow_junctions() {
        let temp = TempTree::new("junction", &[("real/file", 500)]);
        let made = std::process::Command::new("cmd")
            .args(["/c", "mklink", "/J"])
            .arg(temp.0.join("link"))
            .arg(temp.0.join("real"))
            .output()
            .unwrap();
        assert!(made.status.success());

        let root = Analyzer::default()
            .scan(temp.path(), |_| {})
            .unwrap()
            .folder;
        assert_eq!((root.size_bytes, root.folders), (500, 1));
        // Remove the link itself first, so cleaning up cannot reach through it.
        fs::remove_dir(temp.0.join("link")).unwrap();
    }

    #[test]
    fn a_cancelled_scan_keeps_the_previous_result() {
        let temp = TempTree::new("cancel", &[("file", 100)]);
        let analyzer = Analyzer::default();
        analyzer.scan(temp.path(), |_| {}).unwrap();
        let cancelled = analyzer.scan(temp.path(), |_| analyzer.cancel());
        assert!(matches!(cancelled, Err(AppError::Cancelled)));
        assert_eq!(analyzer.folder(0).unwrap().size_bytes, 100);
    }

    #[test]
    fn rejects_paths_it_cannot_open() {
        let analyzer = Analyzer::default();
        for path in ["", "folder", "C:"] {
            assert!(matches!(
                analyzer.scan(path, |_| {}),
                Err(AppError::InvalidPath)
            ));
        }
        let missing = std::env::temp_dir().join("rebyte-does-not-exist");
        assert!(analyzer.scan(missing.to_str().unwrap(), |_| {}).is_err());
    }
}
