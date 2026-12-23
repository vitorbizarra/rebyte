use serde::{Serialize, Serializer, ser::SerializeStruct};

/// Every failure a command can report. Serialised as `{ kind, message }` so the
/// UI can branch on `kind` without parsing text.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("Could not read system information: {0}")]
    SystemInfo(String),
    #[error("{context}: {source}")]
    Io {
        context: String,
        source: std::io::Error,
    },
    #[error("Access denied: {0}")]
    PermissionDenied(String),
    #[error("Enter a full path, such as C:\\Users")]
    InvalidPath,
    /// Refused on purpose.
    #[error("{0}")]
    Protected(String),
    #[error("{0}")]
    Gone(&'static str),
    #[error("Cancelled")]
    Cancelled,
    #[error("{0}")]
    Update(String),
    #[error("Internal error: {0}")]
    Internal(String),
}

pub type AppResult<T> = Result<T, AppError>;

impl AppError {
    pub fn io(context: impl Into<String>, source: std::io::Error) -> Self {
        let context = context.into();
        if source.kind() == std::io::ErrorKind::PermissionDenied {
            Self::PermissionDenied(context)
        } else {
            Self::Io { context, source }
        }
    }

    fn kind(&self) -> &'static str {
        match self {
            Self::SystemInfo(_) => "systemInfo",
            Self::Io { .. } => "io",
            Self::PermissionDenied(_) => "permissionDenied",
            Self::InvalidPath => "invalidPath",
            Self::Protected(_) => "protected",
            Self::Gone(_) => "gone",
            Self::Cancelled => "cancelled",
            Self::Update(_) => "update",
            Self::Internal(_) => "internal",
        }
    }
}

impl Serialize for AppError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut state = serializer.serialize_struct("AppError", 2)?;
        state.serialize_field("kind", self.kind())?;
        state.serialize_field("message", &self.to_string())?;
        state.end()
    }
}
