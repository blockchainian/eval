pub mod clock;
pub mod error;
pub mod store;
pub mod types;

pub use crate::clock::{Clock, ManualClock, SystemClock};
pub use crate::error::StoreError;
pub use crate::store::KvStore;
pub use crate::types::{Entry, EntryMeta, SetOptions};
