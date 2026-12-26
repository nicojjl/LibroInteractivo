//! Núcleo candidato Rust/WASM para el curso "Redes de computadoras".
//! Contrato versionado (schema_version = 1) alineado con `js/redes-engine.js`.
//! Estado: CANDIDATO no activo como motor principal hasta compilar, correr
//! `cargo test`, verificar paridad completa contra JS y medir ventaja real.

pub const SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Ipv4Info {
    pub ip: u32,
    pub prefix: u8,
    pub mask: u32,
    pub network: u32,
    pub broadcast: u32,
    pub usable_hosts: u32,
}

pub fn parse_ipv4(input: &str) -> Option<u32> {
    let trimmed = input.trim();
    let mut parts = trimmed.split('.');
    let mut out: u32 = 0;
    let mut count = 0;
    for part in parts.by_ref() {
        if part.is_empty() || part.len() > 3 || !part.bytes().all(|b| b.is_ascii_digit()) {
            return None;
        }
        let val: u32 = part.parse().ok()?;
        if val > 255 {
            return None;
        }
        out = (out << 8) | val;
        count += 1;
    }
    if count == 4 { Some(out) } else { None }
}

pub fn format_ipv4(addr: u32) -> String {
    format!(
        "{}.{}.{}.{}",
        (addr >> 24) & 255,
        (addr >> 16) & 255,
        (addr >> 8) & 255,
        addr & 255
    )
}

pub fn mask_from_prefix(prefix: u8) -> u32 {
    if prefix == 0 {
        0
    } else if prefix >= 32 {
        u32::MAX
    } else {
        u32::MAX << (32 - prefix)
    }
}

pub fn ipv4_info(ip: &str, prefix: u8) -> Option<Ipv4Info> {
    if prefix > 32 {
        return None;
    }
    let addr = parse_ipv4(ip)?;
    let mask = mask_from_prefix(prefix);
    let network = addr & mask;
    let broadcast = network | !mask;
    let total = if prefix == 0 { 1u64 << 32 } else { 1u64 << (32 - prefix) };
    let usable_hosts = if prefix >= 31 { 0 } else { (total - 2) as u32 };
    Some(Ipv4Info { ip: addr, prefix, mask, network, broadcast, usable_hosts })
}

pub fn same_subnet(ip_a: &str, pref_a: u8, ip_b: &str, pref_b: u8) -> bool {
    let (Some(a), Some(b)) = (parse_ipv4(ip_a), parse_ipv4(ip_b)) else {
        return false;
    };
    let ma = mask_from_prefix(pref_a);
    let mb = mask_from_prefix(pref_b);
    (a & ma) == (b & ma) && (a & mb) == (b & mb)
}

pub fn subnets_overlap(ip_a: &str, pref_a: u8, ip_b: &str, pref_b: u8) -> bool {
    let (Some(a), Some(b)) = (ipv4_info(ip_a, pref_a), ipv4_info(ip_b, pref_b)) else {
        return false;
    };
    a.network <= b.broadcast && b.network <= a.broadcast
}

pub fn subnet_inside(child_ip: &str, child_pref: u8, parent_ip: &str, parent_pref: u8) -> bool {
    let (Some(c), Some(p)) = (ipv4_info(child_ip, child_pref), ipv4_info(parent_ip, parent_pref)) else {
        return false;
    };
    c.network >= p.network && c.broadcast <= p.broadcast
}

pub fn expand_ipv6(raw: &str) -> Option<[u16; 8]> {
    let clean = raw.trim().to_ascii_lowercase();
    let base = clean.split('/').next()?;
    if base.is_empty() || base.contains('%') || base.matches("::").count() > 1 {
        return None;
    }
    let halves: Vec<&str> = base.split("::").collect();
    let left: Vec<&str> = if halves[0].is_empty() { vec![] } else { halves[0].split(':').collect() };
    let right: Vec<&str> = if halves.len() == 2 && !halves[1].is_empty() {
        halves[1].split(':').collect()
    } else {
        vec![]
    };
    let missing = if halves.len() == 2 {
        let used = left.len() + right.len();
        if used >= 8 { return None; }
        8 - used
    } else {
        if left.len() != 8 { return None; }
        0
    };
    let mut groups = [0u16; 8];
    let mut idx = 0;
    for g in left {
        if g.is_empty() || g.len() > 4 { return None; }
        groups[idx] = u16::from_str_radix(g, 16).ok()?;
        idx += 1;
    }
    idx += missing;
    for g in right {
        if g.is_empty() || g.len() > 4 { return None; }
        groups[idx] = u16::from_str_radix(g, 16).ok()?;
        idx += 1;
    }
    Some(groups)
}

pub fn same_ipv6(a: &str, b: &str) -> bool {
    match (expand_ipv6(a), expand_ipv6(b)) {
        (Some(ea), Some(eb)) => ea == eb,
        _ => false,
    }
}

pub fn same_ipv6_prefix64(a: &str, b: &str) -> bool {
    match (expand_ipv6(a), expand_ipv6(b)) {
        (Some(ea), Some(eb)) => ea[..4] == eb[..4],
        _ => false,
    }
}

/// Exportación ABI estable para verificar versión del contrato desde WASM.
#[no_mangle]
pub extern "C" fn redes_schema_version() -> u32 {
    SCHEMA_VERSION
}

/// Exportación ABI estable para comprobar si dos IPv4 pertenecen a la misma subred.
#[no_mangle]
pub extern "C" fn redes_same_subnet_u32(ip_a: u32, pref_a: u8, ip_b: u32, pref_b: u8) -> u32 {
    let ma = mask_from_prefix(pref_a);
    let mb = mask_from_prefix(pref_b);
    if (ip_a & ma) == (ip_b & ma) && (ip_a & mb) == (ip_b & mb) { 1 } else { 0 }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ipv4_vlsm_parity() {
        let a = ipv4_info("10.20.0.10", 26).unwrap();
        assert_eq!(format_ipv4(a.network), "10.20.0.0");
        assert_eq!(format_ipv4(a.broadcast), "10.20.0.63");
        assert_eq!(a.usable_hosts, 62);
        assert!(subnet_inside("10.20.0.64", 27, "10.20.0.0", 24));
        assert!(!subnets_overlap("10.20.0.0", 26, "10.20.0.64", 27));
        assert!(subnets_overlap("10.20.0.0", 26, "10.20.0.32", 27));
    }

    #[test]
    fn ipv6_equivalence_and_prefix() {
        assert!(same_ipv6("2001:db8:10::10", "2001:0db8:0010:0000:0000:0000:0000:0010"));
        assert!(!same_ipv6("2001:db8:10::10", "2001:db8:10::20"));
        assert!(same_ipv6_prefix64("2001:db8:10::10", "2001:db8:10::20"));
        assert!(!same_ipv6_prefix64("2001:db8:10::10", "2001:db8:20::10"));
        assert!(expand_ipv6("2001::db8::10").is_none());
    }
}
