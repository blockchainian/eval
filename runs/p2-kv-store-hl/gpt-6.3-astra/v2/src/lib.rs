//! Ordered in-memory storage with millisecond TTLs and nested transactions.

mod clock;
mod error;
mod store;

pub use clock::{Clock, ManualClock, SystemClock};
pub use error::Error;
pub use store::{Entry, Metadata, Store, WriteOptions};
