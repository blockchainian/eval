//! A zero-dependency transactional in-memory key-value store with per-key
//! TTLs, versions, conditional writes, ordered prefix scans and nested
//! transactions.

mod clock;
mod entry;
mod error;
mod store;

pub use clock::{Clock, ManualClock, SystemClock};
pub use entry::{Entry, EntryMeta, WriteOptions};
pub use error::KvError;
pub use store::Store;
