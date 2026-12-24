//! Transactional in-memory key-value store with per-key TTL and versioning.

mod clock;
mod error;
mod store;

pub use clock::ManualClock;
pub use error::StoreError;
pub use store::{Entry, PutOptions, Store, WriteMeta};
