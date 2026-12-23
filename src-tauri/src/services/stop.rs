use std::sync::{
    Arc, Mutex, MutexGuard, PoisonError,
    atomic::{AtomicBool, Ordering},
};

/// Stops long work from another thread. One piece of work runs at a time.
#[derive(Default)]
pub struct StopSwitch(Mutex<Arc<AtomicBool>>);

impl StopSwitch {
    /// Stops whatever is running and returns the switch for what comes next.
    pub fn renew(&self) -> Arc<AtomicBool> {
        let next = Arc::new(AtomicBool::new(false));
        std::mem::replace(&mut *lock(&self.0), Arc::clone(&next)).store(true, Ordering::Relaxed);
        next
    }

    pub fn stop(&self) {
        lock(&self.0).store(true, Ordering::Relaxed);
    }
}

/// For data that is valid between any two statements, whatever happened to the thread.
pub fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}
