//! Transactional in-memory key-value store with per-key TTL, optimistic
//! concurrency control, ordered prefix scans and nested transactions.

pub mod clock;
pub mod error;
pub mod store;
pub mod types;

pub use clock::{Clock, ManualClock, SystemClock};
pub use error::StoreError;
pub use store::KvStore;
pub use types::{Entry, EntryMeta, SetOptions};
