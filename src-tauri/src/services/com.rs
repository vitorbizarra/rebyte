#![allow(unsafe_code)]

use std::marker::PhantomData;

use windows::{
    Win32::System::Com::{
        COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE, CoInitializeEx, CoUninitialize,
    },
    core::Result,
};

/// The Windows shell needs COM. It works on this thread for as long as this exists,
/// and cannot be sent to another one.
pub struct Com(PhantomData<*const ()>);

impl Com {
    pub fn start() -> Result<Self> {
        // SAFETY: matched by CoUninitialize in Drop, on the same thread.
        unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) }.ok()?;
        Ok(Self(PhantomData))
    }
}

impl Drop for Com {
    fn drop(&mut self) {
        // SAFETY: matches the successful CoInitializeEx in `start`.
        unsafe { CoUninitialize() };
    }
}
