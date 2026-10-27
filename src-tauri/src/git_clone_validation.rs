use std::path::{Component, Path};
use std::sync::atomic::{AtomicU64, Ordering};

static PROBE_ID: AtomicU64 = AtomicU64::new(0);

#[tauri::command]
pub(crate) fn git_validate_clone_destination(
    parent_path: String,
    folder_name: String,
) -> Result<(), String> {
    validate_clone_destination(&parent_path, &folder_name)
}

fn validate_clone_destination(parent_path: &str, folder_name: &str) -> Result<(), String> {
    if !is_valid_folder_name(folder_name) {
        return Err("invalid_folder_name".into());
    }

    let parent = Path::new(parent_path);
    if !parent.is_absolute() || !parent.is_dir() {
        return Err("parent_not_reachable".into());
    }

    let target = parent.join(folder_name);
    if std::fs::symlink_metadata(&target).is_ok() {
        return Err("target_exists".into());
    }

    ensure_parent_is_writable(parent)?;
    Ok(())
}

fn is_valid_folder_name(folder_name: &str) -> bool {
    if folder_name.trim().is_empty()
        || folder_name == "."
        || folder_name == ".."
        || folder_name.contains('\0')
        || folder_name.contains('/')
        || folder_name.contains('\\')
    {
        return false;
    }

    let mut components = Path::new(folder_name).components();
    if !matches!(components.next(), Some(Component::Normal(_))) || components.next().is_some() {
        return false;
    }

    #[cfg(windows)]
    {
        let trimmed = folder_name.trim_end_matches([' ', '.']);
        if trimmed != folder_name
            || folder_name.chars().any(|character| {
                character.is_control()
                    || matches!(character, '<' | '>' | ':' | '"' | '|' | '?' | '*')
            })
        {
            return false;
        }

        let device_name = folder_name
            .split('.')
            .next()
            .unwrap_or_default()
            .to_ascii_uppercase();
        if matches!(
            device_name.as_str(),
            "CON"
                | "PRN"
                | "AUX"
                | "NUL"
                | "COM1"
                | "COM2"
                | "COM3"
                | "COM4"
                | "COM5"
                | "COM6"
                | "COM7"
                | "COM8"
                | "COM9"
                | "LPT1"
                | "LPT2"
                | "LPT3"
                | "LPT4"
                | "LPT5"
                | "LPT6"
                | "LPT7"
                | "LPT8"
                | "LPT9"
                | "COM¹"
                | "COM²"
                | "COM³"
                | "LPT¹"
                | "LPT²"
                | "LPT³"
        ) {
            return false;
        }
    }

    true
}

fn ensure_parent_is_writable(parent: &Path) -> Result<(), String> {
    for _ in 0..8 {
        let id = PROBE_ID.fetch_add(1, Ordering::Relaxed);
        let probe = parent.join(format!(
            ".carteiro-clone-validation-{}-{id}",
            std::process::id()
        ));
        match std::fs::create_dir(&probe) {
            Ok(()) => {
                return std::fs::remove_dir(&probe).map_err(|_| "parent_not_reachable".to_string())
            }
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(_) => return Err("parent_not_reachable".into()),
        }
    }
    Err("parent_not_reachable".into())
}

#[cfg(test)]
mod tests {
    use super::{is_valid_folder_name, validate_clone_destination};

    #[test]
    fn rejects_path_components_and_empty_names() {
        for name in [
            "",
            " ",
            ".",
            "..",
            "../outside",
            "nested/name",
            "nested\\name",
        ] {
            assert!(
                !is_valid_folder_name(name),
                "accepted invalid folder name {name:?}"
            );
        }
        assert!(is_valid_folder_name("valid-repository_1"));
        assert!(is_valid_folder_name("dépôt"));
    }

    #[test]
    fn validates_parent_reachability_and_writable_access_using_real_filesystem() {
        let parent =
            tempfile::tempdir_in(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("target"))
                .unwrap();
        assert_eq!(
            validate_clone_destination(parent.path().to_str().unwrap(), "repository"),
            Ok(())
        );
        assert_eq!(
            validate_clone_destination(
                parent.path().join("missing").to_str().unwrap(),
                "repository"
            ),
            Err("parent_not_reachable".into())
        );
        assert_eq!(
            validate_clone_destination(parent.path().to_str().unwrap(), "../outside"),
            Err("invalid_folder_name".into())
        );
    }

    #[test]
    fn refuses_an_existing_target_directory_or_file() {
        let parent =
            tempfile::tempdir_in(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("target"))
                .unwrap();
        let target = parent.path().join("repository");
        std::fs::create_dir(&target).unwrap();
        assert_eq!(
            validate_clone_destination(parent.path().to_str().unwrap(), "repository"),
            Err("target_exists".into())
        );
        std::fs::write(target.join("README.md"), "occupied").unwrap();
        assert_eq!(
            validate_clone_destination(parent.path().to_str().unwrap(), "repository"),
            Err("target_exists".into())
        );
        std::fs::remove_file(target.join("README.md")).unwrap();
        std::fs::remove_dir(&target).unwrap();
        std::fs::write(&target, "occupied").unwrap();
        assert_eq!(
            validate_clone_destination(parent.path().to_str().unwrap(), "repository"),
            Err("target_exists".into())
        );
    }
}
