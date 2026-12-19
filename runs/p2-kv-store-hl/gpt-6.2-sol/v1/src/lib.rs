//! An in-memory key-value store with TTLs and nested transactions.

mod clock;
mod entry;
mod error;
mod store;

pub use entry::{Entry, WriteMetadata, WriteOptions};
pub use error::StoreError;
pub use store::KvStore;
