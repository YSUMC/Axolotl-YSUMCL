//! Read-only game-directory browsing and explicit, non-overwriting file imports.
use serde::Serialize;
use std::path::{Component, Path, PathBuf};

fn invalid(message: &str) -> crate::Error {
    crate::ErrorKind::InputError(message.to_string()).into()
}

fn relative_parts(value: &str) -> crate::Result<Vec<&str>> {
    if value.len() > 4096
        || value.contains('\\')
        || value.contains(':')
        || value.chars().any(char::is_control)
    {
        return Err(invalid("Invalid relative directory"));
    }
    if Path::new(value)
        .components()
        .any(|part| !matches!(part, Component::Normal(_)))
    {
        return Err(invalid("Directory must stay inside the game folder"));
    }
    let parts: Vec<_> =
        value.split('/').filter(|part| !part.is_empty()).collect();
    for part in &parts {
        let stem = part.split('.').next().unwrap_or("").to_ascii_uppercase();
        if matches!(*part, "." | "..")
            || part.ends_with([' ', '.'])
            || part.contains(['<', '>', '"', '|', '?', '*'])
            || matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
            || (stem.len() == 4
                && (stem.starts_with("COM") || stem.starts_with("LPT"))
                && stem.as_bytes()[3].is_ascii_digit())
        {
            return Err(invalid("Invalid directory name"));
        }
    }
    Ok(parts)
}

fn is_link(metadata: &std::fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        metadata.file_attributes() & 0x400 != 0
    }
    #[cfg(not(windows))]
    {
        metadata.file_type().is_symlink()
    }
}

fn resolve(
    root: &Path,
    relative: &str,
    create: bool,
) -> crate::Result<PathBuf> {
    let mut path = root.to_path_buf();
    for part in relative_parts(relative)? {
        path.push(part);
        match std::fs::symlink_metadata(&path) {
            Ok(metadata) if is_link(&metadata) => {
                return Err(invalid(
                    "Linked directories cannot be browsed or imported into",
                ));
            }
            Ok(_) => {}
            Err(error)
                if create && error.kind() == std::io::ErrorKind::NotFound =>
            {
                std::fs::create_dir(&path)?
            }
            Err(error) => return Err(error.into()),
        }
        if !crate::util::io::canonicalize(&path)?.starts_with(root) {
            return Err(invalid("Directory is outside the game folder"));
        }
    }
    Ok(path)
}

#[derive(Serialize)]
pub struct ResourceEntry {
    pub name: String,
    pub path: String,
    pub directory: bool,
    pub blocked: bool,
    pub bytes: u64,
}

#[derive(Serialize)]
pub struct ResourceDirectory {
    pub root: String,
    pub path: String,
    pub exists: bool,
    pub truncated: bool,
    pub entries: Vec<ResourceEntry>,
}

fn list(root: &Path, relative: &str) -> crate::Result<ResourceDirectory> {
    relative_parts(relative)?;
    let mut result = ResourceDirectory {
        root: root.to_string_lossy().into(),
        path: relative.into(),
        exists: true,
        truncated: false,
        entries: vec![],
    };
    let path = match resolve(root, relative, false) {
        Ok(path) => path,
        Err(error) if !root.join(relative).exists() => {
            // Still check every existing parent; dangling or escaping links are not an empty folder.
            let mut probe = root.to_path_buf();
            for part in relative_parts(relative)? {
                probe.push(part);
                match std::fs::symlink_metadata(&probe) {
                    Ok(metadata) if is_link(&metadata) => return Err(error),
                    Ok(_) => {}
                    Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                        result.exists = false;
                        return Ok(result);
                    }
                    Err(_) => return Err(error),
                }
            }
            return Err(error);
        }
        Err(error) => return Err(error),
    };
    for entry in std::fs::read_dir(path)? {
        if result.entries.len() == 10000 {
            result.truncated = true;
            break;
        }
        let entry = entry?;
        let metadata = std::fs::symlink_metadata(entry.path())?;
        let name = entry.file_name().to_string_lossy().into_owned();
        let path = if relative.is_empty() {
            name.clone()
        } else {
            format!("{relative}/{name}")
        };
        result.entries.push(ResourceEntry {
            name,
            path,
            directory: metadata.is_dir(),
            blocked: is_link(&metadata),
            bytes: metadata.len(),
        });
    }
    result.entries.sort_by(|a, b| {
        b.directory
            .cmp(&a.directory)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    Ok(result)
}

pub async fn browse_resources(
    instance_id: &str,
    relative: String,
) -> crate::Result<ResourceDirectory> {
    let root = super::get_full_path(instance_id).await?;
    tokio::task::spawn_blocking(move || list(&root, &relative)).await?
}

pub async fn read_resource_text(
    instance_id: &str,
    relative: String,
) -> crate::Result<String> {
    let root = super::get_full_path(instance_id).await?;
    tokio::task::spawn_blocking(move || {
        use std::io::Read;
        let path = resolve(&root, &relative, false)?;
        let file = std::fs::File::open(path)?;
        if !file.metadata()?.is_file() || file.metadata()?.len() > 1024 * 1024 {
            return Err(invalid(
                "Only UTF-8 text files up to 1 MiB can be previewed",
            ));
        }
        let mut bytes = Vec::new();
        file.take(1024 * 1024 + 1).read_to_end(&mut bytes)?;
        if bytes.len() > 1024 * 1024 || bytes.contains(&0) {
            return Err(invalid("This file cannot be previewed as text"));
        }
        String::from_utf8(bytes)
            .map_err(|_| invalid("This file cannot be previewed as text"))
    })
    .await?
}

#[derive(Serialize)]
pub struct ResourceImportResult {
    pub copied: Vec<String>,
    pub skipped: Vec<String>,
    pub failed: Vec<String>,
}

fn copy_files(
    root: &Path,
    relative: &str,
    sources: Vec<PathBuf>,
) -> crate::Result<ResourceImportResult> {
    if sources.is_empty() || sources.len() > 256 {
        return Err(invalid("Choose between 1 and 256 files"));
    }
    let target = resolve(root, relative, true)?;
    if !target.is_dir() {
        return Err(invalid("Import destination must be a directory"));
    }
    let mut result = ResourceImportResult {
        copied: vec![],
        skipped: vec![],
        failed: vec![],
    };
    for source in sources {
        let name = source
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_string();
        let outcome = (|| -> crate::Result<bool> {
            if name.is_empty() || relative_parts(&name)?.len() != 1 {
                return Err(invalid("Invalid file name"));
            }
            let metadata = std::fs::symlink_metadata(&source)?;
            if !metadata.is_file() || is_link(&metadata) {
                return Err(invalid("Only regular files can be imported"));
            }
            let mut input = std::fs::File::open(&source)?;
            let dest = target.join(&name);
            // Exclusive creation also prevents writing through an existing symlink or hard link.
            let mut output = match std::fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&dest)
            {
                Ok(file) => file,
                Err(error)
                    if error.kind() == std::io::ErrorKind::AlreadyExists =>
                {
                    return Ok(false);
                }
                Err(error) => return Err(error.into()),
            };
            if let Err(error) = std::io::copy(&mut input, &mut output)
                .and_then(|_| output.sync_all())
            {
                drop(output);
                let _ = std::fs::remove_file(dest);
                return Err(error.into());
            }
            Ok(true)
        })();
        match outcome {
            Ok(true) => result.copied.push(name),
            Ok(false) => result.skipped.push(name),
            Err(_) => result.failed.push(name),
        }
    }
    Ok(result)
}

pub async fn import_resource_files(
    instance_id: &str,
    relative: String,
    sources: Vec<PathBuf>,
) -> crate::Result<ResourceImportResult> {
    relative_parts(&relative)?;
    let maintenance = super::lock_instance_maintenance(instance_id).await;
    if relative
        .split('/')
        .next()
        .is_some_and(|part| part.eq_ignore_ascii_case("mods"))
    {
        crate::managed::ensure_content_editable(instance_id).await?;
    }
    let root = super::get_full_path(instance_id).await?;
    tokio::task::spawn_blocking(move || {
        // Keep deletion/backup from racing a copy, even if the IPC caller disconnects.
        let _maintenance = maintenance;
        copy_files(&root, &relative, sources)
    })
    .await?
}

/// Rename a blueprint without overwriting another file, or retain it in a recovery folder.
pub async fn change_blueprint(
    instance_id: &str,
    relative: String,
    new_name: Option<String>,
) -> crate::Result<()> {
    let maintenance = super::lock_instance_maintenance(instance_id).await;
    let root = super::get_full_path(instance_id).await?;
    tokio::task::spawn_blocking(move || {
        let _maintenance = maintenance;
        change_blueprint_file(&root, &relative, new_name.as_deref())
    })
    .await?
}

fn change_blueprint_file(
    root: &Path,
    relative: &str,
    new_name: Option<&str>,
) -> crate::Result<()> {
    let parts = relative_parts(relative)?;
    if parts.len() < 2
        || parts[0] != "schematics"
        || !relative.to_ascii_lowercase().ends_with(".nbt")
    {
        return Err(invalid("Choose an NBT blueprint inside schematics"));
    }
    let source = resolve(root, relative, false)?;
    if !source.is_file() {
        return Err(invalid("Blueprint is not a file"));
    }
    let destination = if let Some(name) = new_name {
        if relative_parts(name)?.len() != 1
            || !name.to_ascii_lowercase().ends_with(".nbt")
        {
            return Err(invalid("Blueprint names must end in .nbt"));
        }
        if source.file_name().and_then(|n| n.to_str()) == Some(name) {
            return Ok(());
        }
        source
            .parent()
            .ok_or_else(|| invalid("Invalid blueprint path"))?
            .join(name)
    } else {
        resolve(
            root,
            &format!(".launcher-blueprint-trash/{}", uuid::Uuid::new_v4()),
            true,
        )?
        .join(
            source
                .file_name()
                .ok_or_else(|| invalid("Invalid blueprint name"))?,
        )
    };
    let mut input = std::fs::File::open(&source)?;
    let mut output = std::fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&destination)?;
    if let Err(error) =
        std::io::copy(&mut input, &mut output).and_then(|_| output.sync_all())
    {
        drop(output);
        let _ = std::fs::remove_file(&destination);
        return Err(error.into());
    }
    drop(input);
    drop(output);
    std::fs::remove_file(source)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn blueprint_changes_never_overwrite_and_keep_removed_files() {
        let game = tempfile::tempdir().unwrap();
        let root = crate::util::io::canonicalize(game.path()).unwrap();
        std::fs::create_dir(root.join("schematics")).unwrap();
        std::fs::write(root.join("schematics/a.nbt"), b"original").unwrap();
        std::fs::write(root.join("schematics/b.nbt"), b"other").unwrap();
        assert!(
            change_blueprint_file(&root, "schematics/a.nbt", Some("b.nbt"))
                .is_err()
        );
        assert!(
            change_blueprint_file(
                &root,
                "schematics/a.nbt",
                Some("../mods/a.jar")
            )
            .is_err()
        );
        change_blueprint_file(&root, "schematics/a.nbt", Some("renamed.nbt"))
            .unwrap();
        change_blueprint_file(&root, "schematics/renamed.nbt", None).unwrap();
        assert!(!root.join("schematics/renamed.nbt").exists());
        let backup = std::fs::read_dir(root.join(".launcher-blueprint-trash"))
            .unwrap()
            .next()
            .unwrap()
            .unwrap()
            .path()
            .join("renamed.nbt");
        assert_eq!(std::fs::read(backup).unwrap(), b"original");
    }
    #[test]
    fn rejects_escape_and_windows_special_paths() {
        for path in [
            "../saves",
            "/etc",
            "C:/Windows",
            "a/../b",
            "a\\b",
            "a:N",
            "NUL.txt",
            "dir./file",
            "a\0b",
        ] {
            assert!(relative_parts(path).is_err(), "{path:?}");
        }
        assert!(relative_parts("saves/世界/schematics").is_ok());
        assert!(relative_parts("").is_ok());
    }
    #[test]
    fn imports_arbitrary_resources_without_overwriting_or_moving_sources() {
        let game = tempfile::tempdir().unwrap();
        let source = tempfile::tempdir().unwrap();
        let file = source.path().join("blueprint.nbt");
        std::fs::write(&file, b"blueprint").unwrap();
        let root = crate::util::io::canonicalize(game.path()).unwrap();
        assert!(!list(&root, "saves/world/schematics").unwrap().exists);
        let first =
            copy_files(&root, "saves/world/schematics", vec![file.clone()])
                .unwrap();
        assert_eq!(first.copied, ["blueprint.nbt"]);
        std::fs::write(&file, b"different").unwrap();
        let second = copy_files(
            &root,
            "saves/world/schematics",
            vec![file.clone(), source.path().to_path_buf()],
        )
        .unwrap();
        assert_eq!(second.skipped, ["blueprint.nbt"]);
        assert_eq!(second.failed.len(), 1);
        assert_eq!(
            std::fs::read(root.join("saves/world/schematics/blueprint.nbt"))
                .unwrap(),
            b"blueprint"
        );
        assert!(file.exists());
    }
    #[cfg(unix)]
    #[test]
    fn cannot_follow_links_outside_game_directory() {
        let game = tempfile::tempdir().unwrap();
        let outside = tempfile::tempdir().unwrap();
        std::os::unix::fs::symlink(outside.path(), game.path().join("linked"))
            .unwrap();
        let root = crate::util::io::canonicalize(game.path()).unwrap();
        assert!(list(&root, "linked").is_err());
        assert!(resolve(&root, "linked/new", true).is_err());
    }
}
