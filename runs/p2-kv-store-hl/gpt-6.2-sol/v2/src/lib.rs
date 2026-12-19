//! An in-memory key-value store with expiration and nested transactions.

mod clock;
mod error;
mod scopes;
mod store;

pub use error::StoreError;
pub use store::{Entry, KvStore, WriteMetadata, WriteOptions};
