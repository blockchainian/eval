//! A transactional in-memory key-value store with per-key TTLs and versions.

mod clock;
mod errors;
mod store;
mod types;

pub use clock::{Clock, ManualClock, SystemClock};
pub use errors::KvError;
pub use store::KvStore;
pub use types::{Entry, EntryMetadata, WriteOptions};
