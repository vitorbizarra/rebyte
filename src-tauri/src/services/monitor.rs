use std::{
    sync::Mutex,
    time::{Duration, Instant},
};

use sysinfo::{CpuRefreshKind, MemoryRefreshKind, RefreshKind, System};

use crate::{
    errors::{AppError, AppResult},
    models::{CpuUsage, MemoryUsage, ResourceSnapshot, SystemInfo},
};

/// After a gap this long (minimised window, sleep) the CPU delta would average
/// the whole gap instead of describing the present, so it is discarded.
pub const STALE_SAMPLE_AFTER: Duration = Duration::from_secs(15);

/// Samples CPU and memory on demand. There is no background thread: CPU load is
/// the difference between two consecutive calls, so the state lives here.
#[derive(Default)]
pub struct Monitor {
    state: Mutex<Option<Sampler>>,
}

struct Sampler {
    system: System,
    sampled_at: Instant,
    cpu: CpuUsage,
}

impl Sampler {
    fn new() -> AppResult<Self> {
        let system = System::new_with_specifics(
            RefreshKind::nothing()
                .with_cpu(CpuRefreshKind::nothing().with_usage())
                .with_memory(MemoryRefreshKind::nothing().with_ram()),
        )
        .map_err(|e| AppError::SystemInfo(e.to_string()))?;
        Ok(Self {
            system,
            sampled_at: Instant::now(),
            cpu: CpuUsage::default(),
        })
    }

    fn refresh_cpu(&mut self) {
        let elapsed = self.sampled_at.elapsed();
        // Calls closer together than this give meaningless deltas.
        if elapsed < sysinfo::MINIMUM_CPU_UPDATE_INTERVAL {
            return;
        }
        self.system.refresh_cpu_usage();
        self.sampled_at = Instant::now();
        self.cpu = if elapsed > STALE_SAMPLE_AFTER {
            CpuUsage::default()
        } else {
            CpuUsage {
                usage_percent: Some(self.system.global_cpu_usage().clamp(0.0, 100.0)),
                per_core_percent: self
                    .system
                    .cpus()
                    .iter()
                    .map(|cpu| cpu.usage().clamp(0.0, 100.0))
                    .collect(),
            }
        };
    }
}

impl Monitor {
    fn with_sampler<T>(&self, f: impl FnOnce(&mut Sampler) -> T) -> AppResult<T> {
        let mut guard = self
            .state
            .lock()
            .map_err(|_| AppError::Internal("monitor state is poisoned".into()))?;
        let sampler = match guard.as_mut() {
            Some(sampler) => sampler,
            None => guard.insert(Sampler::new()?),
        };
        Ok(f(sampler))
    }

    pub fn snapshot(&self) -> AppResult<ResourceSnapshot> {
        self.with_sampler(|sampler| {
            sampler.refresh_cpu();
            sampler
                .system
                .refresh_memory_specifics(MemoryRefreshKind::nothing().with_ram());
            let total = sampler.system.total_memory();
            if total == 0 {
                return Err(AppError::SystemInfo("memory size is unavailable".into()));
            }
            let available = sampler.system.available_memory().min(total);
            Ok(ResourceSnapshot {
                cpu: sampler.cpu.clone(),
                memory: MemoryUsage {
                    total_bytes: total,
                    used_bytes: total - available,
                    available_bytes: available,
                },
                uptime_seconds: System::uptime().ok(),
            })
        })?
    }

    pub fn system_info(&self) -> AppResult<SystemInfo> {
        self.with_sampler(|sampler| {
            let cpus = sampler.system.cpus();
            SystemInfo {
                host_name: System::host_name().ok(),
                os_version: System::long_os_version().ok(),
                kernel_version: System::kernel_version().ok(),
                cpu_brand: cpus
                    .first()
                    .map(|cpu| cpu.brand().trim().to_owned())
                    .filter(|brand| !brand.is_empty()),
                physical_cores: System::physical_core_count().ok(),
                logical_cores: cpus.len(),
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cpu_usage_needs_two_spaced_samples() {
        let monitor = Monitor::default();
        assert!(monitor.snapshot().unwrap().cpu.usage_percent.is_none());

        std::thread::sleep(sysinfo::MINIMUM_CPU_UPDATE_INTERVAL * 2);
        let cpu = monitor.snapshot().unwrap().cpu;
        let usage = cpu.usage_percent.expect("second sample has a delta");
        assert!((0.0..=100.0).contains(&usage));
        assert_eq!(
            cpu.per_core_percent.len(),
            monitor.system_info().unwrap().logical_cores
        );

        // An immediate third call reuses the last value rather than a noisy one.
        assert_eq!(monitor.snapshot().unwrap().cpu.usage_percent, Some(usage));
    }

    #[test]
    fn memory_figures_add_up() {
        let memory = Monitor::default().snapshot().unwrap().memory;
        assert!(memory.used_bytes > 0);
        assert_eq!(
            memory.used_bytes + memory.available_bytes,
            memory.total_bytes
        );
    }
}
