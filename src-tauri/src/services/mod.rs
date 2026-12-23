//! Operating system access. Nothing in here knows about Tauri.

pub mod analyzer;
pub mod cleaner;
pub mod monitor;
#[cfg(windows)]
mod recycle;
pub mod startup;
pub mod storage;
pub mod terminal;
#[cfg(test)]
mod test_support;
