//! Operating system access. Nothing in here knows about Tauri.

pub mod analyzer;
pub mod cleaner;
#[cfg(windows)]
mod com;
#[cfg(windows)]
mod icons;
pub mod junk;
pub mod monitor;
pub mod processes;
#[cfg(windows)]
mod recycle;
pub mod startup;
mod stop;
pub mod storage;
pub mod terminal;
#[cfg(test)]
mod test_support;
