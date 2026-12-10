//! Transactional in-memory key-value store with TTL, per-key versioning,
//! conditional writes, ordered prefix scans and nested transactions.

mod clock;
mod entry;
mod error;
mod options;
mod store;

pub use clock::{Clock, ManualClock, SystemClock};
pub use entry::{Entry, EntryMeta};
pub use error::{KvError, KvResult};
pub use options::WriteOptions;
pub use store::KvStore;
