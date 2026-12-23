//! Operating system access. Nothing in here knows about Tauri.

pub mod analyzer;
pub mod monitor;
pub mod startup;
pub mod storage;
pub mod terminal;
#[cfg(test)]
mod test_support;
