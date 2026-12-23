use std::{fs, path::PathBuf};

/// A folder in the system's temporary folder, removed at the end of the test.
pub struct TempTree(pub PathBuf);

impl TempTree {
    pub fn new(name: &str, files: &[(&str, usize)]) -> Self {
        let root = std::env::temp_dir().join(format!("rebyte-test-{}-{name}", std::process::id()));
        for (path, size) in files {
            let path = root.join(path);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, vec![0; *size]).unwrap();
        }
        Self(root)
    }

    pub fn path(&self) -> &str {
        self.0.to_str().unwrap()
    }

    /// Makes a junction, which needs no special rights.
    #[cfg(windows)]
    pub fn link(&self, link: &str, target: &str) {
        let made = std::process::Command::new("cmd")
            .args(["/c", "mklink", "/J"])
            .arg(self.0.join(link))
            .arg(self.0.join(target))
            .output()
            .unwrap();
        assert!(made.status.success());
    }
}

impl Drop for TempTree {
    fn drop(&mut self) {
        // Does not follow links.
        let _ = fs::remove_dir_all(&self.0);
    }
}
