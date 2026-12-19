//! Zero-dependency in-memory key-value store with per-key TTL, versioning,
//! conditional writes, ordered prefix scans and nested transactions.

mod clock;
mod entry;
mod error;
mod store;

pub use clock::{Clock, ManualClock, SystemClock};
pub use entry::{Entry, EntryMeta, WriteOptions};
pub use error::KvError;
pub use store::KvStore;
