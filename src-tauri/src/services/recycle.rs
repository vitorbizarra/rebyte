//! Moves files to the Recycle Bin through the Windows shell. The only unsafe code
//! in Rebyte: the shell has no safe interface for this.
#![allow(unsafe_code)]

use std::{fs, io, path::Path};

use windows::{
    Win32::{
        Foundation::E_ABORT,
        System::Com::{
            CLSCTX_ALL, COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE, CoCreateInstance,
            CoInitializeEx, CoUninitialize,
        },
        UI::Shell::{
            FOF_NO_UI, FOFX_ADDUNDORECORD, FOFX_RECYCLEONDELETE, FileOperation, IFileOperation,
            IFileOperationProgressSink, IFileOperationProgressSink_Impl, IShellItem,
            SHCreateItemFromParsingName, SHQUERYRBINFO, SHQueryRecycleBinW,
            TSF_DELETE_RECYCLE_IF_POSSIBLE,
        },
    },
    core::{HRESULT, HSTRING, PCWSTR, Ref, Result, implement},
};

use crate::models::BinInfo;

/// What is in the bins of all drives.
pub fn info() -> Result<BinInfo> {
    let mut info = SHQUERYRBINFO {
        cbSize: size_of::<SHQUERYRBINFO>() as u32,
        ..Default::default()
    };
    // SAFETY: `info` outlives the call and its size is set.
    unsafe { SHQueryRecycleBinW(PCWSTR::null(), &mut info) }?;
    Ok(BinInfo {
        items: info.i64NumItems.max(0) as u64,
        size_bytes: info.i64Size.max(0) as u64,
    })
}

/// Keeps COM running on the current thread, which should do nothing else.
pub struct RecycleBin(());

impl RecycleBin {
    pub fn open() -> Result<Self> {
        // SAFETY: matched by CoUninitialize in Drop, on the same thread because the
        // raw COM state is never sent anywhere.
        unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) }.ok()?;
        Ok(Self(()))
    }

    /// True when the item is gone from its place. Never deletes permanently: what the
    /// bin cannot take stays where it is.
    pub fn take(&self, path: &Path) -> bool {
        // The shell drops these endings and would act on a different file.
        let name = path.as_os_str().to_string_lossy();
        if name.ends_with(['.', ' ']) {
            return false;
        }
        self.try_take(path).is_ok()
            && fs::symlink_metadata(path).is_err_and(|e| e.kind() == io::ErrorKind::NotFound)
    }

    fn try_take(&self, path: &Path) -> Result<()> {
        // SAFETY: COM is initialised while `self` exists, and every pointer passed
        // here belongs to a value that outlives the call.
        unsafe {
            let item: IShellItem = SHCreateItemFromParsingName(&HSTRING::from(path), None)?;
            let operation: IFileOperation = CoCreateInstance(&FileOperation, None, CLSCTX_ALL)?;
            operation.SetOperationFlags(FOF_NO_UI | FOFX_ADDUNDORECORD | FOFX_RECYCLEONDELETE)?;
            let guard: IFileOperationProgressSink = RecycleOnly.into();
            operation.DeleteItem(&item, &guard)?;
            operation.PerformOperations()
        }
    }
}

impl Drop for RecycleBin {
    fn drop(&mut self) {
        // SAFETY: matches the successful CoInitializeEx in `open`.
        unsafe { CoUninitialize() };
    }
}

/// Windows silently deletes for good what does not fit in the bin, or is on a drive
/// without one. It announces that through a missing flag, which stops it here.
#[implement(IFileOperationProgressSink)]
struct RecycleOnly;

impl IFileOperationProgressSink_Impl for RecycleOnly_Impl {
    fn PreDeleteItem(&self, flags: u32, _: Ref<IShellItem>) -> Result<()> {
        if flags & TSF_DELETE_RECYCLE_IF_POSSIBLE.0 as u32 == 0 {
            return Err(E_ABORT.into());
        }
        Ok(())
    }

    fn StartOperations(&self) -> Result<()> {
        Ok(())
    }
    fn FinishOperations(&self, _: HRESULT) -> Result<()> {
        Ok(())
    }
    fn PreRenameItem(&self, _: u32, _: Ref<IShellItem>, _: &PCWSTR) -> Result<()> {
        Ok(())
    }
    fn PostRenameItem(
        &self,
        _: u32,
        _: Ref<IShellItem>,
        _: &PCWSTR,
        _: HRESULT,
        _: Ref<IShellItem>,
    ) -> Result<()> {
        Ok(())
    }
    fn PreMoveItem(
        &self,
        _: u32,
        _: Ref<IShellItem>,
        _: Ref<IShellItem>,
        _: &PCWSTR,
    ) -> Result<()> {
        Ok(())
    }
    fn PostMoveItem(
        &self,
        _: u32,
        _: Ref<IShellItem>,
        _: Ref<IShellItem>,
        _: &PCWSTR,
        _: HRESULT,
        _: Ref<IShellItem>,
    ) -> Result<()> {
        Ok(())
    }
    fn PreCopyItem(
        &self,
        _: u32,
        _: Ref<IShellItem>,
        _: Ref<IShellItem>,
        _: &PCWSTR,
    ) -> Result<()> {
        Ok(())
    }
    fn PostCopyItem(
        &self,
        _: u32,
        _: Ref<IShellItem>,
        _: Ref<IShellItem>,
        _: &PCWSTR,
        _: HRESULT,
        _: Ref<IShellItem>,
    ) -> Result<()> {
        Ok(())
    }
    fn PostDeleteItem(
        &self,
        _: u32,
        _: Ref<IShellItem>,
        _: HRESULT,
        _: Ref<IShellItem>,
    ) -> Result<()> {
        Ok(())
    }
    fn PreNewItem(&self, _: u32, _: Ref<IShellItem>, _: &PCWSTR) -> Result<()> {
        Ok(())
    }
    fn PostNewItem(
        &self,
        _: u32,
        _: Ref<IShellItem>,
        _: &PCWSTR,
        _: &PCWSTR,
        _: u32,
        _: HRESULT,
        _: Ref<IShellItem>,
    ) -> Result<()> {
        Ok(())
    }
    fn UpdateProgress(&self, _: u32, _: u32) -> Result<()> {
        Ok(())
    }
    fn ResetTimer(&self) -> Result<()> {
        Ok(())
    }
    fn PauseTimer(&self) -> Result<()> {
        Ok(())
    }
    fn ResumeTimer(&self) -> Result<()> {
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::test_support::TempTree;

    #[test]
    #[ignore = "needs the C$ administrative share"]
    fn never_deletes_what_cannot_be_recycled() {
        let temp = TempTree::new("no-bin", &[("file", 1)]);
        let file = temp.0.join("file");
        // Network paths have no Recycle Bin.
        let shared = file.to_str().unwrap().replacen("C:", r"\\localhost\C$", 1);
        assert!(Path::new(&shared).exists());

        assert!(!RecycleBin::open().unwrap().take(Path::new(&shared)));
        assert!(file.exists());
    }
}
