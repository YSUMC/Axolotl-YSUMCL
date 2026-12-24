use super::*;

fn vec3(root: &NbtCompound, key: &str) -> Result<[i32; 3], String> {
    let list = root
        .get::<_, &NbtList>(key)
        .map_err(|_| format!("Missing {key}"))?;
    if list.len() != 3 {
        return Err(format!("Invalid {key}"));
    }
    let mut result = [0; 3];
    for (i, value) in list.iter().enumerate() {
        let NbtTag::Int(value) = value else {
            return Err(format!("Invalid {key}"));
        };
        result[i] = *value;
    }
    Ok(result)
}

pub(super) fn parse(
    root: NbtCompound,
    source_path: String,
    file_name: String,
    source_instance_id: Option<String>,
    cancellation: Option<&AtomicBool>,
) -> Result<PreviewSession, String> {
    let signed = vec3(&root, "size")?;
    if signed.iter().any(|n| *n <= 0) {
        return Err("Invalid blueprint dimensions".into());
    }
    let size = signed.map(|n| n as u32);
    validate_volume(size)?;
    let palette = root
        .get::<_, &NbtList>("palette")
        .or_else(|_| {
            root.get::<_, &NbtList>("palettes")
                .and_then(|lists| lists.get::<&NbtList>(0))
        })
        .map_err(|_| "Blueprint has no palette")?;
    validate_palette_size(palette.len())?;
    let states = parse_litematic_palette(palette)?;
    let blocks = root
        .get::<_, &NbtList>("blocks")
        .map_err(|_| "Blueprint has no blocks")?;
    if blocks.len() > 1_000_000 {
        return Err(
            "Blueprint exceeds the one million block preview limit".into()
        );
    }
    let mut builder = SessionBuilder::new();
    let indices: Vec<_> = states
        .iter()
        .map(|state| {
            if state.is_air() {
                0
            } else {
                builder.palette_index(state.clone())
            }
        })
        .collect();
    let mut region = builder.new_region(
        "structure".into(),
        file_name.clone(),
        [0; 3],
        size,
        [0; 3],
    )?;
    let mut positions = std::collections::HashSet::new();
    let mut block_entities = 0;
    for (i, tag) in blocks.iter().enumerate() {
        if i % CHUNK_VOLUME == 0 {
            ensure_not_cancelled(cancellation)?;
        }
        let NbtTag::Compound(block) = tag else {
            return Err("Invalid blueprint block".into());
        };
        let pos = vec3(block, "pos")?;
        if (0..3).any(|axis| pos[axis] < 0 || pos[axis] >= signed[axis])
            || !positions.insert(pos)
        {
            return Err(
                "Blueprint contains duplicate or out-of-bounds blocks".into()
            );
        }
        let state = block
            .get::<_, i32>("state")
            .map_err(|_| "Missing block state")?;
        let index = *indices
            .get(usize::try_from(state).map_err(|_| "Invalid block state")?)
            .ok_or("Invalid block palette index")?;
        if index != 0 {
            region.put_block(pos, index);
            builder.record_material(index);
        }
        if block.get::<_, &NbtCompound>("nbt").is_ok() {
            block_entities += 1;
        }
    }
    builder.finish_region(region);
    builder.finish(ManifestMetadata {
        source_path,
        source_instance_id,
        file_name,
        format: "vanilla_structure".into(),
        format_version: 1,
        data_version: root.get::<_, i32>("DataVersion").ok(),
        name: None,
        description: None,
        author: None,
        created_at: None,
        modified_at: None,
        entity_count: nbt_list_len(&root, "entities") as u64,
        block_entity_count: block_entities,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn fixture(bytes: &[u8]) -> NbtCompound {
        read_root(bytes).unwrap()
    }
    #[test]
    fn reads_real_create_blueprints_and_preserves_states() {
        for (bytes, size, count) in [
            (
                &include_bytes!("fixtures/alloy_smelter.nbt")[..],
                [3, 3, 3],
                17,
            ),
            (
                &include_bytes!("fixtures/fan_array.nbt")[..],
                [20, 9, 7],
                595,
            ),
        ] {
            let session = parse(
                fixture(bytes),
                "test.nbt".into(),
                "test.nbt".into(),
                None,
                None,
            )
            .unwrap();
            assert_eq!(session.manifest.size, size);
            assert_eq!(session.manifest.block_count, count);
            assert_eq!(
                session
                    .manifest
                    .materials
                    .iter()
                    .map(|m| m.count)
                    .sum::<u64>(),
                count
            );
            assert!(
                session
                    .manifest
                    .palette
                    .iter()
                    .any(|s| s.properties.contains_key("facing"))
            );
        }
    }
    #[test]
    fn rejects_invalid_positions_and_palette_indices() {
        let bytes = include_bytes!("fixtures/alloy_smelter.nbt");
        for (key, value) in [
            ("state", NbtTag::Int(999)),
            ("pos", NbtTag::List(NbtList::from(vec![-1i32, 0, 0]))),
        ] {
            let mut root = fixture(bytes);
            let mut block = NbtCompound::new();
            block.insert("pos", NbtList::from(vec![0i32, 0, 0]));
            block.insert("state", 0i32);
            block.insert(key, value);
            root.insert("blocks", NbtList::from(vec![block]));
            assert!(parse(root, "".into(), "".into(), None, None).is_err());
        }
    }
}
