//! Transactional in-memory key-value store with per-key TTL and versioning.

mod clock;
mod errors;
mod store;
mod types;

pub use clock::{Clock, ManualClock, SystemClock};
pub use errors::KvError;
pub use store::KvStore;
pub use types::{Entry, SetOptions, WriteMetadata};
