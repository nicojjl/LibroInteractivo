//! Motor determinista Rust/WASM para el laboratorio libre de "Redes de computadoras".
//! Contrato versionado (schema_version = 1), cero dependencias externas.
//!
//! Mantiene el estado real de la LAN en Rust:
//! - Dispositivos (PC, Switch, Router, Server, Cloud) con IDs y MACs deterministas
//! - Interfaces explícitas y estado de ocupación / compatibilidad de medios
//! - Enlaces punto a punto validados (rechaza puerto ocupado, mismo equipo, medio incompatible)
//! - Tablas MAC por switch y caché ARP por equipo
//! - Simulación discreta de ping IPv4: ARP Request/Reply (o cache hit) + ICMP Echo Request/Reply
//!   y diagnóstico de enlace desconectado / sin ruta / subred distinta.

use std::collections::{BTreeMap, VecDeque};
use std::slice;
use std::str;

mod engine_v2;

pub const SCHEMA_VERSION: u32 = 1;

// ---------------------------------------------------------------------------
// Utilidades IPv4 / IPv6 (ABI histórica preservada)
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Serializador JSON mínimo (cero dependencias externas)
// ---------------------------------------------------------------------------

pub(crate) fn json_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 2);
    out.push('"');
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

fn json_err(code: &str, message: &str, rev: u32) -> String {
    format!(
        "{{\"ok\":false,\"engine\":\"rust-wasm\",\"schemaVersion\":{},\"rev\":{},\"code\":{},\"error\":{}}}",
        SCHEMA_VERSION,
        rev,
        json_escape(code),
        json_escape(message)
    )
}

// ---------------------------------------------------------------------------
// Modelo de estado de la LAN en Rust
// ---------------------------------------------------------------------------

#[derive(Debug, Clone)]
pub struct PortDef {
    pub id: String,
    pub name: String,
    pub media: String, // "ethernet" | "serial" | "console"
}

#[derive(Debug, Clone)]
pub struct Device {
    pub id: String,
    pub kind: String, // "pc" | "switch" | "router" | "server" | "cloud"
    pub label: String,
    pub mac: String,
    pub ip: String,
    pub prefix: u8,
    pub gateway: String,
    pub x: i32,
    pub y: i32,
    pub ports: Vec<PortDef>,
    pub arp_cache: BTreeMap<String, String>, // ip -> mac
    pub mac_table: BTreeMap<String, String>, // mac -> port_id (para switches)
}

#[derive(Debug, Clone)]
pub struct Link {
    pub id: String,
    pub a_node: String,
    pub a_port: String,
    pub b_node: String,
    pub b_port: String,
    pub cable: String, // "auto" | "ethernet" | "console"
    pub up: bool,
}

#[derive(Debug, Clone)]
pub struct SimEvent {
    pub step: u32,
    pub proto: String, // "ARP" | "ICMP" | "SWITCH" | "ERROR"
    pub kind: String,
    pub from: String,
    pub to: String,
    pub link_id: String,
    pub detail: String,
}

#[derive(Debug, Clone)]
pub struct LanEngine {
    pub rev: u32,
    pub next_mac: u32,
    pub next_link: u32,
    pub counts: BTreeMap<String, u32>,
    pub nodes: Vec<Device>,
    pub links: Vec<Link>,
    pub last_events: Vec<SimEvent>,
    pub last_summary: String,
    pub last_reached: Option<bool>,
    pub last_src: String,
    pub last_dst: String,
}

impl Default for LanEngine {
    fn default() -> Self {
        Self::new()
    }
}

fn default_ports_for_kind(kind: &str) -> Vec<PortDef> {
    match kind {
        "pc" | "server" => vec![
            PortDef { id: "Fa0".into(), name: "FastEthernet0".into(), media: "ethernet".into() },
            PortDef { id: "RS232".into(), name: "RS 232".into(), media: "console".into() },
        ],
        "switch" => {
            let mut v = Vec::with_capacity(24);
            for i in 1..=24 {
                v.push(PortDef {
                    id: format!("Fa0/{}", i),
                    name: format!("FastEthernet0/{}", i),
                    media: "ethernet".into(),
                });
            }
            v
        }
        "router" => vec![
            PortDef { id: "Gi0/0/0".into(), name: "GigabitEthernet0/0/0".into(), media: "ethernet".into() },
            PortDef { id: "Gi0/0/1".into(), name: "GigabitEthernet0/0/1".into(), media: "ethernet".into() },
            PortDef { id: "Gi0/0/2".into(), name: "GigabitEthernet0/0/2".into(), media: "ethernet".into() },
            PortDef { id: "Con0".into(), name: "Console".into(), media: "console".into() },
        ],
        "cloud" => vec![
            PortDef { id: "Eth6".into(), name: "Ethernet6".into(), media: "ethernet".into() },
        ],
        _ => vec![],
    }
}

fn normalize_port_id(dev: &Device, raw: &str) -> Option<PortDef> {
    let r = raw.trim();
    if r.is_empty() {
        return None;
    }
    for p in &dev.ports {
        if p.id.eq_ignore_ascii_case(r) || p.name.eq_ignore_ascii_case(r) {
            return Some(p.clone());
        }
    }
    // Alias frecuentes usados por la UI JS ("FastEthernet0" <-> "Fa0", "FastEthernet0/1" <-> "Fa0/1")
    let lower = r.to_ascii_lowercase();
    for p in &dev.ports {
        let p_low = p.id.to_ascii_lowercase();
        if (lower == "eth0" || lower == "fa0" || lower == "fastethernet0") && p_low == "fa0" {
            return Some(p.clone());
        }
        if lower.starts_with("fa0/") && p_low == lower {
            return Some(p.clone());
        }
        if lower.starts_with("fastethernet0/") {
            let suffix = &lower["fastethernet0/".len()..];
            if p_low == format!("fa0/{}", suffix) {
                return Some(p.clone());
            }
        }
    }
    None
}

impl LanEngine {
    pub fn new() -> Self {
        Self {
            rev: 0,
            next_mac: 1,
            next_link: 1,
            counts: BTreeMap::new(),
            nodes: Vec::new(),
            links: Vec::new(),
            last_events: Vec::new(),
            last_summary: "Sin simulación ejecutada.".into(),
            last_reached: None,
            last_src: String::new(),
            last_dst: String::new(),
        }
    }

    pub fn reset(&mut self) {
        *self = Self::new();
    }

    fn alloc_mac(&mut self) -> String {
        let m = self.next_mac;
        self.next_mac += 1;
        format!("02:00:00:00:{:02X}:{:02X}", (m >> 8) & 0xFF, m & 0xFF)
    }

    fn node_idx(&self, id: &str) -> Option<usize> {
        self.nodes.iter().position(|n| n.id == id)
    }

    fn port_link(&self, node_id: &str, port_id: &str) -> Option<&Link> {
        self.links.iter().find(|l| {
            (l.a_node == node_id && l.a_port == port_id)
                || (l.b_node == node_id && l.b_port == port_id)
        })
    }

    fn clear_dynamic_caches(&mut self) {
        for n in &mut self.nodes {
            n.arp_cache.clear();
            n.mac_table.clear();
        }
    }

    pub fn create_device(&mut self, kind_raw: &str, label_raw: &str, x: i32, y: i32) -> Result<Device, (&'static str, String)> {
        let kind = kind_raw.trim().to_ascii_lowercase();
        let (prefix_id, prefix_lbl) = match kind.as_str() {
            "pc" => ("pc", "PC"),
            "switch" => ("sw", "Switch"),
            "router" => ("r", "Router"),
            "server" => ("srv", "Server"),
            "cloud" => ("cld", "Cloud"),
            _ => return Err(("INVALID_DEVICE_TYPE", format!("Tipo de equipo no soportado: {}", kind_raw))),
        };
        let c = self.counts.entry(kind.clone()).or_insert(0);
        *c += 1;
        let num = *c;
        let id = format!("{}-{}", prefix_id, num);
        let label = if label_raw.trim().is_empty() {
            if kind == "switch" {
                format!("{}-{}", prefix_lbl, num - 1)
            } else {
                format!("{}-{}", prefix_lbl, num)
            }
        } else {
            label_raw.trim().to_string()
        };
        let mac = self.alloc_mac();
        let dev = Device {
            id,
            kind: kind.clone(),
            label,
            mac,
            ip: String::new(),
            prefix: 24,
            gateway: String::new(),
            x,
            y,
            ports: default_ports_for_kind(&kind),
            arp_cache: BTreeMap::new(),
            mac_table: BTreeMap::new(),
        };
        self.nodes.push(dev.clone());
        self.rev += 1;
        Ok(dev)
    }

    pub fn remove_device(&mut self, id: &str) -> Result<(), (&'static str, String)> {
        let Some(idx) = self.node_idx(id) else {
            return Err(("NODE_NOT_FOUND", format!("Equipo no encontrado: {}", id)));
        };
        self.nodes.remove(idx);
        self.links.retain(|l| l.a_node != id && l.b_node != id);
        self.clear_dynamic_caches();
        self.rev += 1;
        Ok(())
    }

    pub fn move_device(&mut self, id: &str, x: i32, y: i32) -> Result<Device, (&'static str, String)> {
        let Some(idx) = self.node_idx(id) else {
            return Err(("NODE_NOT_FOUND", format!("Equipo no encontrado: {}", id)));
        };
        self.nodes[idx].x = x;
        self.nodes[idx].y = y;
        self.rev += 1;
        Ok(self.nodes[idx].clone())
    }

    pub fn rename_device(&mut self, id: &str, label: &str) -> Result<Device, (&'static str, String)> {
        let trimmed = label.trim();
        if trimmed.is_empty() {
            return Err(("INVALID_LABEL", "El nombre del equipo no puede estar vacío.".into()));
        }
        let Some(idx) = self.node_idx(id) else {
            return Err(("NODE_NOT_FOUND", format!("Equipo no encontrado: {}", id)));
        };
        self.nodes[idx].label = trimmed.to_string();
        self.rev += 1;
        Ok(self.nodes[idx].clone())
    }

    pub fn set_ipv4(&mut self, id: &str, ip_raw: &str, prefix: u8, gw_raw: &str) -> Result<Device, (&'static str, String)> {
        let Some(idx) = self.node_idx(id) else {
            return Err(("NODE_NOT_FOUND", format!("Equipo no encontrado: {}", id)));
        };
        let ip = ip_raw.trim();
        if !ip.is_empty() {
            if parse_ipv4(ip).is_none() {
                return Err(("INVALID_IPV4", format!("Dirección IPv4 inválida: {}", ip)));
            }
            if prefix > 32 {
                return Err(("INVALID_PREFIX", format!("Prefijo fuera de rango (0-32): /{}", prefix)));
            }
        }
        let gw = gw_raw.trim();
        if !gw.is_empty() && parse_ipv4(gw).is_none() {
            return Err(("INVALID_GATEWAY", format!("Puerta de enlace inválida: {}", gw)));
        }
        self.nodes[idx].ip = ip.to_string();
        self.nodes[idx].prefix = prefix;
        self.nodes[idx].gateway = gw.to_string();
        self.clear_dynamic_caches();
        self.rev += 1;
        Ok(self.nodes[idx].clone())
    }

    pub fn port_statuses_json(&self, node_id: &str, cable_raw: &str) -> String {
        let Some(idx) = self.node_idx(node_id) else {
            return json_err("NODE_NOT_FOUND", &format!("Equipo no encontrado: {}", node_id), self.rev);
        };
        let cable = cable_raw.trim().to_ascii_lowercase();
        let dev = &self.nodes[idx];
        let mut items = Vec::with_capacity(dev.ports.len());
        for p in &dev.ports {
            let compat = if cable == "auto" || cable.is_empty() {
                p.media == "ethernet"
            } else if cable == "ethernet" {
                p.media == "ethernet"
            } else if cable == "console" {
                p.media == "console"
            } else {
                false
            };
            let existing = self.port_link(&dev.id, &p.id);
            let (status, status_label, reason, peer_label, link_id) = if !compat {
                (
                    "incompatible",
                    "No compatible",
                    format!("El puerto {} ({}) no admite cable {}.", p.name, p.media, cable),
                    String::new(),
                    String::new(),
                )
            } else if let Some(lnk) = existing {
                let peer_id = if lnk.a_node == dev.id { &lnk.b_node } else { &lnk.a_node };
                let peer_port = if lnk.a_node == dev.id { &lnk.b_port } else { &lnk.a_port };
                let peer_name = self
                    .node_idx(peer_id)
                    .map(|pi| self.nodes[pi].label.clone())
                    .unwrap_or_else(|| peer_id.clone());
                (
                    "occupied",
                    "Ocupado",
                    format!("Conectado a {} ({}).", peer_name, peer_port),
                    peer_name,
                    lnk.id.clone(),
                )
            } else {
                ("free", "Libre", "Disponible para conectar.".into(), String::new(), String::new())
            };
            items.push(format!(
                "{{\"id\":{},\"name\":{},\"media\":{},\"status\":{},\"statusLabel\":{},\"reason\":{},\"peerLabel\":{},\"linkId\":{},\"up\":{}}}",
                json_escape(&p.id),
                json_escape(&p.name),
                json_escape(&p.media),
                json_escape(status),
                json_escape(status_label),
                json_escape(&reason),
                json_escape(&peer_label),
                json_escape(&link_id),
                if existing.map(|l| l.up).unwrap_or(false) { "true" } else { "false" }
            ));
        }
        format!(
            "{{\"ok\":true,\"engine\":\"rust-wasm\",\"schemaVersion\":{},\"rev\":{},\"ports\":[{}]}}",
            SCHEMA_VERSION,
            self.rev,
            items.join(",")
        )
    }

    pub fn connect_ports(
        &mut self,
        a_id: &str,
        a_port_raw: &str,
        b_id: &str,
        b_port_raw: &str,
        cable_raw: &str,
    ) -> Result<Link, (&'static str, String)> {
        if a_id == b_id {
            return Err(("SAME_DEVICE", "No puedes conectar un equipo consigo mismo.".into()));
        }
        let Some(ia) = self.node_idx(a_id) else {
            return Err(("NODE_NOT_FOUND", format!("Equipo de origen no encontrado: {}", a_id)));
        };
        let Some(ib) = self.node_idx(b_id) else {
            return Err(("NODE_NOT_FOUND", format!("Equipo de destino no encontrado: {}", b_id)));
        };
        let cable = {
            let c = cable_raw.trim().to_ascii_lowercase();
            if c.is_empty() { "auto".to_string() } else { c }
        };
        let expected_media = if cable == "console" { "console" } else { "ethernet" };

        let pa = if a_port_raw.trim().is_empty() {
            if cable != "auto" {
                return Err(("PORT_REQUIRED", "Debes elegir un puerto de origen.".into()));
            }
            self.nodes[ia]
                .ports
                .iter()
                .find(|p| p.media == expected_media && self.port_link(a_id, &p.id).is_none())
                .cloned()
                .ok_or(("PORT_BUSY", format!("No hay puertos libres compatibles en {}.", self.nodes[ia].label)))?
        } else {
            normalize_port_id(&self.nodes[ia], a_port_raw)
                .ok_or(("PORT_NOT_FOUND", format!("Puerto inexistente {} en {}.", a_port_raw, self.nodes[ia].label)))?
        };

        let pb = if b_port_raw.trim().is_empty() {
            if cable != "auto" {
                return Err(("PORT_REQUIRED", "Debes elegir un puerto de destino.".into()));
            }
            self.nodes[ib]
                .ports
                .iter()
                .find(|p| p.media == expected_media && self.port_link(b_id, &p.id).is_none())
                .cloned()
                .ok_or(("PORT_BUSY", format!("No hay puertos libres compatibles en {}.", self.nodes[ib].label)))?
        } else {
            normalize_port_id(&self.nodes[ib], b_port_raw)
                .ok_or(("PORT_NOT_FOUND", format!("Puerto inexistente {} en {}.", b_port_raw, self.nodes[ib].label)))?
        };

        if pa.media != expected_media || pb.media != expected_media || pa.media != pb.media {
            return Err((
                "MEDIA_INCOMPATIBLE",
                format!(
                    "Medios incompatibles: {} ({}) ↔ {} ({}) con cable {}.",
                    pa.name, pa.media, pb.name, pb.media, cable
                ),
            ));
        }
        if let Some(existing) = self.port_link(a_id, &pa.id) {
            return Err((
                "PORT_BUSY",
                format!(
                    "El puerto {} de {} ya está ocupado por el enlace {}.",
                    pa.name, self.nodes[ia].label, existing.id
                ),
            ));
        }
        if let Some(existing) = self.port_link(b_id, &pb.id) {
            return Err((
                "PORT_BUSY",
                format!(
                    "El puerto {} de {} ya está ocupado por el enlace {}.",
                    pb.name, self.nodes[ib].label, existing.id
                ),
            ));
        }

        let id = format!("lnk-{}", self.next_link);
        self.next_link += 1;
        let lnk = Link {
            id,
            a_node: a_id.to_string(),
            a_port: pa.id,
            b_node: b_id.to_string(),
            b_port: pb.id,
            cable: if cable == "auto" { "ethernet".into() } else { cable },
            up: true,
        };
        self.links.push(lnk.clone());
        self.rev += 1;
        Ok(lnk)
    }

    pub fn disconnect_link(&mut self, link_id: &str) -> Result<(), (&'static str, String)> {
        let before = self.links.len();
        self.links.retain(|l| l.id != link_id);
        if self.links.len() == before {
            return Err(("LINK_NOT_FOUND", format!("Enlace no encontrado: {}", link_id)));
        }
        self.clear_dynamic_caches();
        self.rev += 1;
        Ok(())
    }

    /// BFS determinista sobre enlaces Ethernet activos.
    /// Devuelve la secuencia de (node_id, ingress_link_id, ingress_port_id, egress_port_id).
    fn find_ethernet_path(&self, src_id: &str, dst_id: &str) -> Option<Vec<(String, String, String, String)>> {
        if src_id == dst_id {
            return Some(vec![]);
        }
        let mut queue = VecDeque::new();
        let mut visited: BTreeMap<String, (String, String, String, String)> = BTreeMap::new();
        queue.push_back(src_id.to_string());
        visited.insert(src_id.to_string(), (String::new(), String::new(), String::new(), String::new()));

        while let Some(curr) = queue.pop_front() {
            if curr == dst_id {
                break;
            }
            for lnk in &self.links {
                if !lnk.up || lnk.cable == "console" {
                    continue;
                }
                let (next, out_port, in_port) = if lnk.a_node == curr {
                    (&lnk.b_node, &lnk.a_port, &lnk.b_port)
                } else if lnk.b_node == curr {
                    (&lnk.a_node, &lnk.b_port, &lnk.a_port)
                } else {
                    continue;
                };
                if !visited.contains_key(next) {
                    visited.insert(
                        next.clone(),
                        (curr.clone(), lnk.id.clone(), out_port.clone(), in_port.clone()),
                    );
                    queue.push_back(next.clone());
                }
            }
        }

        if !visited.contains_key(dst_id) {
            return None;
        }
        let mut hops = Vec::new();
        let mut cur = dst_id.to_string();
        while cur != src_id {
            let (prev, lnk_id, out_p, in_p) = visited[&cur].clone();
            hops.push((prev.clone(), lnk_id, out_p, in_p));
            cur = prev;
        }
        hops.reverse();
        Some(hops)
    }

    pub fn simulate_ping(&mut self, src_id: &str, dst_id: &str) -> String {
        self.last_events.clear();
        self.last_src = src_id.to_string();
        self.last_dst = dst_id.to_string();
        let mut step: u32 = 1;

        let (Some(si), Some(di)) = (self.node_idx(src_id), self.node_idx(dst_id)) else {
            let msg = "Equipo de origen o destino no encontrado.".to_string();
            self.last_events.push(SimEvent {
                step,
                proto: "ERROR".into(),
                kind: "NODE_NOT_FOUND".into(),
                from: src_id.into(),
                to: dst_id.into(),
                link_id: String::new(),
                detail: msg.clone(),
            });
            self.last_reached = Some(false);
            self.last_summary = msg;
            return self.simulation_json("NODE_NOT_FOUND");
        };

        let src = self.nodes[si].clone();
        let dst = self.nodes[di].clone();

        if src.ip.is_empty() || dst.ip.is_empty() {
            let msg = format!(
                "Ping fallido: {} ({}) o {} ({}) no tienen IPv4 configurada.",
                src.label,
                if src.ip.is_empty() { "sin IP" } else { &src.ip },
                dst.label,
                if dst.ip.is_empty() { "sin IP" } else { &dst.ip }
            );
            self.last_events.push(SimEvent {
                step,
                proto: "ERROR".into(),
                kind: "MISSING_IP".into(),
                from: src.id.clone(),
                to: dst.id.clone(),
                link_id: String::new(),
                detail: msg.clone(),
            });
            self.last_reached = Some(false);
            self.last_summary = msg;
            return self.simulation_json("MISSING_IP");
        }

        if !same_subnet(&src.ip, src.prefix, &dst.ip, dst.prefix) {
            let msg = format!(
                "Ping fallido: {}/{} y {}/{} están en subredes distintas sin enrutador configurado.",
                src.ip, src.prefix, dst.ip, dst.prefix
            );
            self.last_events.push(SimEvent {
                step,
                proto: "ERROR".into(),
                kind: "DIFFERENT_SUBNET".into(),
                from: src.id.clone(),
                to: dst.id.clone(),
                link_id: String::new(),
                detail: msg.clone(),
            });
            self.last_reached = Some(false);
            self.last_summary = msg;
            return self.simulation_json("DIFFERENT_SUBNET");
        }

        let Some(hops) = self.find_ethernet_path(&src.id, &dst.id) else {
            let msg = format!(
                "Ping fallido (LINK_DOWN / NO_PATH): no hay enlace Ethernet activo entre {} y {}.",
                src.label, dst.label
            );
            self.last_events.push(SimEvent {
                step,
                proto: "ERROR".into(),
                kind: "NO_PATH".into(),
                from: src.id.clone(),
                to: dst.id.clone(),
                link_id: String::new(),
                detail: msg.clone(),
            });
            self.last_reached = Some(false);
            self.last_summary = msg;
            return self.simulation_json("NO_PATH");
        };

        let first_link = hops.first().map(|h| h.1.clone()).unwrap_or_default();
        let last_link = hops.last().map(|h| h.1.clone()).unwrap_or_default();
        let has_arp = self.nodes[si].arp_cache.get(&dst.ip).is_some();

        // 1. ARP Request / Reply si caché vacía
        if !has_arp {
            self.last_events.push(SimEvent {
                step,
                proto: "ARP".into(),
                kind: "ARP_REQUEST".into(),
                from: src.id.clone(),
                to: "broadcast".into(),
                link_id: first_link.clone(),
                detail: format!(
                    "ARP Request (FF:FF:FF:FF:FF:FF): {} ({}) pregunta ¿quién tiene {}?",
                    src.label, src.mac, dst.ip
                ),
            });
            step += 1;

            // Aprendizaje MAC en switches a lo largo del camino
            for (prev_id, lnk_id, _out_p, in_p) in &hops {
                if let Some(lnk) = self.links.iter().find(|l| &l.id == lnk_id) {
                    let next_id = if &lnk.a_node == prev_id { lnk.b_node.clone() } else { lnk.a_node.clone() };
                    if let Some(ni) = self.node_idx(&next_id) {
                        if self.nodes[ni].kind == "switch" {
                            self.nodes[ni].mac_table.insert(src.mac.clone(), in_p.clone());
                            self.last_events.push(SimEvent {
                                step,
                                proto: "SWITCH".into(),
                                kind: "MAC_LEARN".into(),
                                from: next_id.clone(),
                                to: next_id.clone(),
                                link_id: lnk_id.clone(),
                                detail: format!(
                                    "{} aprende MAC origen {} ({}) en puerto {} y difunde ARP Request.",
                                    self.nodes[ni].label, src.mac, src.label, in_p
                                ),
                            });
                            step += 1;
                        }
                    }
                }
            }

            // ARP Reply de destino → origen
            self.nodes[si].arp_cache.insert(dst.ip.clone(), dst.mac.clone());
            self.nodes[di].arp_cache.insert(src.ip.clone(), src.mac.clone());
            for (prev_id, lnk_id, out_p, _in_p) in hops.iter().rev() {
                if let Some(pi) = self.node_idx(prev_id) {
                    if self.nodes[pi].kind == "switch" {
                        self.nodes[pi].mac_table.insert(dst.mac.clone(), out_p.clone());
                    }
                }
                let _ = lnk_id;
            }
            self.last_events.push(SimEvent {
                step,
                proto: "ARP".into(),
                kind: "ARP_REPLY".into(),
                from: dst.id.clone(),
                to: src.id.clone(),
                link_id: last_link.clone(),
                detail: format!(
                    "ARP Reply: {} ({}) responde a {} que {} está en {}.",
                    dst.label, dst.mac, src.label, dst.ip, dst.mac
                ),
            });
            step += 1;
        } else {
            self.last_events.push(SimEvent {
                step,
                proto: "ARP".into(),
                kind: "ARP_CACHE_HIT".into(),
                from: src.id.clone(),
                to: dst.id.clone(),
                link_id: first_link.clone(),
                detail: format!(
                    "Caché ARP: {} ya conoce MAC {} para {} (sin broadcast ARP).",
                    src.label, dst.mac, dst.ip
                ),
            });
            step += 1;
        }

        // 2. ICMP Echo Request (origen → destino)
        for (prev_id, lnk_id, out_p, in_p) in &hops {
            let next_id = self
                .links
                .iter()
                .find(|l| &l.id == lnk_id)
                .map(|l| if &l.a_node == prev_id { l.b_node.clone() } else { l.a_node.clone() })
                .unwrap_or_default();
            let from_lbl = self.node_idx(prev_id).map(|i| self.nodes[i].label.clone()).unwrap_or_default();
            let to_lbl = self.node_idx(&next_id).map(|i| self.nodes[i].label.clone()).unwrap_or_default();
            self.last_events.push(SimEvent {
                step,
                proto: "ICMP".into(),
                kind: "ICMP_ECHO_REQUEST".into(),
                from: prev_id.clone(),
                to: next_id.clone(),
                link_id: lnk_id.clone(),
                detail: format!(
                    "ICMP Echo Request ({} → {}): {} ({}) → {} ({}) por {}.",
                    src.ip, dst.ip, from_lbl, out_p, to_lbl, in_p, lnk_id
                ),
            });
            step += 1;
        }

        // 3. ICMP Echo Reply (destino → origen)
        for (prev_id, lnk_id, out_p, in_p) in hops.iter().rev() {
            let next_id = self
                .links
                .iter()
                .find(|l| &l.id == lnk_id)
                .map(|l| if &l.a_node == prev_id { l.b_node.clone() } else { l.a_node.clone() })
                .unwrap_or_default();
            let from_lbl = self.node_idx(&next_id).map(|i| self.nodes[i].label.clone()).unwrap_or_default();
            let to_lbl = self.node_idx(prev_id).map(|i| self.nodes[i].label.clone()).unwrap_or_default();
            self.last_events.push(SimEvent {
                step,
                proto: "ICMP".into(),
                kind: "ICMP_ECHO_REPLY".into(),
                from: next_id.clone(),
                to: prev_id.clone(),
                link_id: lnk_id.clone(),
                detail: format!(
                    "ICMP Echo Reply ({} → {}): {} ({}) → {} ({}) por {}.",
                    dst.ip, src.ip, from_lbl, in_p, to_lbl, out_p, lnk_id
                ),
            });
            step += 1;
        }

        self.last_reached = Some(true);
        self.last_summary = format!(
            "✓ Ping exitoso (Rust/WASM): respuesta de {} ({}) a {} en {} evento(s){}.",
            dst.label,
            dst.ip,
            src.label,
            self.last_events.len(),
            if has_arp { " (caché ARP activa)" } else { " (incluye ARP)" }
        );
        self.rev += 1;
        self.simulation_json("OK")
    }

    pub fn state_json(&self) -> String {
        let mut nodes_json = Vec::with_capacity(self.nodes.len());
        for n in &self.nodes {
            let ports: Vec<String> = n
                .ports
                .iter()
                .map(|p| {
                    format!(
                        "{{\"id\":{},\"name\":{},\"media\":{}}}",
                        json_escape(&p.id),
                        json_escape(&p.name),
                        json_escape(&p.media)
                    )
                })
                .collect();
            let arp: Vec<String> = n
                .arp_cache
                .iter()
                .map(|(k, v)| format!("{}:{}", json_escape(k), json_escape(v)))
                .collect();
            let macs: Vec<String> = n
                .mac_table
                .iter()
                .map(|(k, v)| format!("{}:{}", json_escape(k), json_escape(v)))
                .collect();
            nodes_json.push(format!(
                "{{\"id\":{},\"type\":{},\"label\":{},\"mac\":{},\"ip\":{},\"prefix\":{},\"gateway\":{},\"x\":{},\"y\":{},\"ports\":[{}],\"arpCache\":{{{}}},\"macTable\":{{{}}}}}",
                json_escape(&n.id),
                json_escape(&n.kind),
                json_escape(&n.label),
                json_escape(&n.mac),
                json_escape(&n.ip),
                n.prefix,
                json_escape(&n.gateway),
                n.x,
                n.y,
                ports.join(","),
                arp.join(","),
                macs.join(",")
            ));
        }

        let mut links_json = Vec::with_capacity(self.links.len());
        for l in &self.links {
            links_json.push(format!(
                "{{\"id\":{},\"from\":{},\"fromPort\":{},\"to\":{},\"toPort\":{},\"cableType\":{},\"up\":{}}}",
                json_escape(&l.id),
                json_escape(&l.a_node),
                json_escape(&l.a_port),
                json_escape(&l.b_node),
                json_escape(&l.b_port),
                json_escape(&l.cable),
                if l.up { "true" } else { "false" }
            ));
        }

        let events_json = self.events_json();
        let reached_str = match self.last_reached {
            Some(true) => "true",
            Some(false) => "false",
            None => "null",
        };
        format!(
            "{{\"ok\":true,\"engine\":\"rust-wasm\",\"schemaVersion\":{},\"rev\":{},\"nodes\":[{}],\"links\":[{}],\"simulation\":{{\"sourceId\":{},\"targetId\":{},\"reached\":{},\"summary\":{},\"events\":[{}]}}}}",
            SCHEMA_VERSION,
            self.rev,
            nodes_json.join(","),
            links_json.join(","),
            json_escape(&self.last_src),
            json_escape(&self.last_dst),
            reached_str,
            json_escape(&self.last_summary),
            events_json
        )
    }

    fn events_json(&self) -> String {
        self.last_events
            .iter()
            .map(|e| {
                let ts = format!("00:00:{:02}", e.step);
                format!(
                    "{{\"step\":{},\"timestamp\":{},\"protocol\":{},\"type\":{},\"label\":{},\"from\":{},\"to\":{},\"sent\":{},\"received\":{},\"linkId\":{},\"reason\":{},\"detail\":{}}}",
                    e.step,
                    json_escape(&ts),
                    json_escape(&e.proto),
                    json_escape(&e.kind),
                    json_escape(&e.kind),
                    json_escape(&e.from),
                    json_escape(&e.to),
                    json_escape(&e.from),
                    json_escape(&e.to),
                    json_escape(&e.link_id),
                    json_escape(&e.detail),
                    json_escape(&e.detail)
                )
            })
            .collect::<Vec<_>>()
            .join(",")
    }

    fn simulation_json(&self, code: &str) -> String {
        let reached = self.last_reached.unwrap_or(false);
        format!(
            "{{\"ok\":{},\"engine\":\"rust-wasm\",\"schemaVersion\":{},\"rev\":{},\"code\":{},\"reached\":{},\"summary\":{},\"events\":[{}],\"state\":{}}}",
            if reached { "true" } else { "false" },
            SCHEMA_VERSION,
            self.rev,
            json_escape(code),
            if reached { "true" } else { "false" },
            json_escape(&self.last_summary),
            self.events_json(),
            self.state_json()
        )
    }
}

// ---------------------------------------------------------------------------
// Estado global WASM (single-threaded) y exportaciones C ABI
// ---------------------------------------------------------------------------

static mut ENGINE: Option<LanEngine> = None;
static mut LAST_JSON: Vec<u8> = Vec::new();

fn with_engine<F, R>(f: F) -> R
where
    F: FnOnce(&mut LanEngine) -> R,
{
    unsafe {
        if ENGINE.is_none() {
            ENGINE = Some(LanEngine::new());
        }
        f(ENGINE.as_mut().unwrap())
    }
}

fn set_last(s: String) -> i32 {
    let ok = s.starts_with("{\"ok\":true");
    unsafe {
        LAST_JSON = s.into_bytes();
    }
    if ok { 1 } else { 0 }
}

unsafe fn read_str<'a>(ptr: *const u8, len: usize) -> &'a str {
    if ptr.is_null() || len == 0 {
        return "";
    }
    let bytes = slice::from_raw_parts(ptr, len);
    str::from_utf8(bytes).unwrap_or("")
}

#[no_mangle]
pub extern "C" fn redes_schema_version() -> u32 {
    SCHEMA_VERSION
}

#[no_mangle]
pub extern "C" fn redes_same_subnet_u32(ip_a: u32, pref_a: u8, ip_b: u32, pref_b: u8) -> u32 {
    let ma = mask_from_prefix(pref_a);
    let mb = mask_from_prefix(pref_b);
    if (ip_a & ma) == (ip_b & ma) && (ip_a & mb) == (ip_b & mb) { 1 } else { 0 }
}

#[no_mangle]
pub extern "C" fn redes_alloc(len: usize) -> *mut u8 {
    let mut buf = Vec::<u8>::with_capacity(len.max(1));
    let ptr = buf.as_mut_ptr();
    std::mem::forget(buf);
    ptr
}

#[no_mangle]
pub extern "C" fn redes_dealloc(ptr: *mut u8, len: usize) {
    if !ptr.is_null() && len > 0 {
        unsafe {
            let _ = Vec::from_raw_parts(ptr, 0, len);
        }
    }
}

#[no_mangle]
pub extern "C" fn redes_last_ptr() -> *const u8 {
    unsafe { LAST_JSON.as_ptr() }
}

#[no_mangle]
pub extern "C" fn redes_last_len() -> usize {
    unsafe { LAST_JSON.len() }
}

#[no_mangle]
pub extern "C" fn redes_reset() -> i32 {
    let json = with_engine(|e| {
        e.reset();
        e.state_json()
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_get_state() -> i32 {
    let json = with_engine(|e| e.state_json());
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_create_device(
    kind_ptr: *const u8,
    kind_len: usize,
    label_ptr: *const u8,
    label_len: usize,
    x: i32,
    y: i32,
) -> i32 {
    let kind = unsafe { read_str(kind_ptr, kind_len) };
    let label = unsafe { read_str(label_ptr, label_len) };
    let json = with_engine(|e| match e.create_device(kind, label, x, y) {
        Ok(dev) => format!(
            "{{\"ok\":true,\"engine\":\"rust-wasm\",\"schemaVersion\":{},\"rev\":{},\"nodeId\":{},\"state\":{}}}",
            SCHEMA_VERSION,
            e.rev,
            json_escape(&dev.id),
            e.state_json()
        ),
        Err((code, msg)) => json_err(code, &msg, e.rev),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_remove_device(id_ptr: *const u8, id_len: usize) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let json = with_engine(|e| match e.remove_device(id) {
        Ok(()) => e.state_json(),
        Err((code, msg)) => json_err(code, &msg, e.rev),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_move_device(id_ptr: *const u8, id_len: usize, x: i32, y: i32) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let json = with_engine(|e| match e.move_device(id, x, y) {
        Ok(_) => e.state_json(),
        Err((code, msg)) => json_err(code, &msg, e.rev),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_rename_device(
    id_ptr: *const u8,
    id_len: usize,
    label_ptr: *const u8,
    label_len: usize,
) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let label = unsafe { read_str(label_ptr, label_len) };
    let json = with_engine(|e| match e.rename_device(id, label) {
        Ok(_) => e.state_json(),
        Err((code, msg)) => json_err(code, &msg, e.rev),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_set_ipv4(
    id_ptr: *const u8,
    id_len: usize,
    ip_ptr: *const u8,
    ip_len: usize,
    prefix: u8,
    gw_ptr: *const u8,
    gw_len: usize,
) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let ip = unsafe { read_str(ip_ptr, ip_len) };
    let gw = unsafe { read_str(gw_ptr, gw_len) };
    let json = with_engine(|e| match e.set_ipv4(id, ip, prefix, gw) {
        Ok(_) => e.state_json(),
        Err((code, msg)) => json_err(code, &msg, e.rev),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_get_port_statuses(
    id_ptr: *const u8,
    id_len: usize,
    cable_ptr: *const u8,
    cable_len: usize,
) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let cable = unsafe { read_str(cable_ptr, cable_len) };
    let json = with_engine(|e| e.port_statuses_json(id, cable));
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_connect_ports(
    a_id_ptr: *const u8,
    a_id_len: usize,
    a_port_ptr: *const u8,
    a_port_len: usize,
    b_id_ptr: *const u8,
    b_id_len: usize,
    b_port_ptr: *const u8,
    b_port_len: usize,
    cable_ptr: *const u8,
    cable_len: usize,
) -> i32 {
    let a_id = unsafe { read_str(a_id_ptr, a_id_len) };
    let a_port = unsafe { read_str(a_port_ptr, a_port_len) };
    let b_id = unsafe { read_str(b_id_ptr, b_id_len) };
    let b_port = unsafe { read_str(b_port_ptr, b_port_len) };
    let cable = unsafe { read_str(cable_ptr, cable_len) };
    let json = with_engine(|e| match e.connect_ports(a_id, a_port, b_id, b_port, cable) {
        Ok(lnk) => format!(
            "{{\"ok\":true,\"engine\":\"rust-wasm\",\"schemaVersion\":{},\"rev\":{},\"linkId\":{},\"state\":{}}}",
            SCHEMA_VERSION,
            e.rev,
            json_escape(&lnk.id),
            e.state_json()
        ),
        Err((code, msg)) => json_err(code, &msg, e.rev),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_disconnect_link(link_id_ptr: *const u8, link_id_len: usize) -> i32 {
    let link_id = unsafe { read_str(link_id_ptr, link_id_len) };
    let json = with_engine(|e| match e.disconnect_link(link_id) {
        Ok(()) => e.state_json(),
        Err((code, msg)) => json_err(code, &msg, e.rev),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_simulate_ping(
    src_ptr: *const u8,
    src_len: usize,
    dst_ptr: *const u8,
    dst_len: usize,
) -> i32 {
    let src = unsafe { read_str(src_ptr, src_len) };
    let dst = unsafe { read_str(dst_ptr, dst_len) };
    let json = with_engine(|e| e.simulate_ping(src, dst));
    set_last(json)
}

// ---------------------------------------------------------------------------
// Estado global y exportaciones C ABI v2 (laboratorios M01–M08 + evaluador)
// ---------------------------------------------------------------------------

static mut ENGINE_V2: Option<engine_v2::LabEngineV2> = None;

fn with_v2<F, R>(f: F) -> R
where
    F: FnOnce(&mut engine_v2::LabEngineV2) -> R,
{
    unsafe {
        if ENGINE_V2.is_none() {
            ENGINE_V2 = Some(engine_v2::LabEngineV2::new());
        }
        f(ENGINE_V2.as_mut().unwrap())
    }
}

fn v2_err(msg: &str) -> String {
    format!(
        "{{\"ok\":false,\"engine\":\"rust-wasm\",\"contractVersion\":{},\"error\":{}}}",
        engine_v2::CONTRACT_VERSION,
        json_escape(msg)
    )
}

#[no_mangle]
pub extern "C" fn redes_contract_version() -> u32 {
    engine_v2::CONTRACT_VERSION
}

#[no_mangle]
pub extern "C" fn redes_load_lab(
    mod_ptr: *const u8,
    mod_len: usize,
    var_ptr: *const u8,
    var_len: usize,
) -> i32 {
    let mod_id = unsafe { read_str(mod_ptr, mod_len) };
    let var_id = unsafe { read_str(var_ptr, var_len) };
    let json = with_v2(|e| match e.load_lab(mod_id, var_id) {
        Ok(()) => e.state_json(),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_get_state() -> i32 {
    let json = with_v2(|e| e.state_json());
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_set_rev(rev: u32) -> i32 {
    let json = with_v2(|e| {
        e.set_rev(rev);
        e.state_json()
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_add_node(
    kind_ptr: *const u8,
    kind_len: usize,
    lbl_ptr: *const u8,
    lbl_len: usize,
    x: i32,
    y: i32,
) -> i32 {
    let kind = unsafe { read_str(kind_ptr, kind_len) };
    let lbl = unsafe { read_str(lbl_ptr, lbl_len) };
    let json = with_v2(|e| match e.add_node(kind, lbl, x, y) {
        Ok(id) => format!(
            "{{\"ok\":true,\"engine\":\"rust-wasm\",\"contractVersion\":{},\"nodeId\":{},\"state\":{}}}",
            engine_v2::CONTRACT_VERSION,
            json_escape(&id),
            e.state_json()
        ),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_remove_node(id_ptr: *const u8, id_len: usize) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let json = with_v2(|e| match e.remove_node(id) {
        Ok(()) => e.state_json(),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_move_node(id_ptr: *const u8, id_len: usize, x: i32, y: i32) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let json = with_v2(|e| match e.move_node(id, x, y) {
        Ok(()) => e.state_json(),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_set_node_cfg(
    id_ptr: *const u8, id_len: usize,
    lbl_ptr: *const u8, lbl_len: usize,
    ip_ptr: *const u8, ip_len: usize,
    prefix: u8,
    gw_ptr: *const u8, gw_len: usize,
    dns_ptr: *const u8, dns_len: usize,
    src_ptr: *const u8, src_len: usize,
    v6_ptr: *const u8, v6_len: usize,
    vlan: u16,
) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let lbl = unsafe { read_str(lbl_ptr, lbl_len) };
    let ip = unsafe { read_str(ip_ptr, ip_len) };
    let gw = unsafe { read_str(gw_ptr, gw_len) };
    let dns = unsafe { read_str(dns_ptr, dns_len) };
    let ip_src = unsafe { read_str(src_ptr, src_len) };
    let v6 = unsafe { read_str(v6_ptr, v6_len) };
    let json = with_v2(|e| match e.set_node_cfg(id, lbl, ip, prefix, gw, dns, ip_src, v6, vlan) {
        Ok(()) => e.state_json(),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_connect_ports(
    from_ptr: *const u8, from_len: usize,
    fp_ptr: *const u8, fp_len: usize,
    to_ptr: *const u8, to_len: usize,
    tp_ptr: *const u8, tp_len: usize,
    mode_ptr: *const u8, mode_len: usize,
    vlan: u16,
    all_ptr: *const u8, all_len: usize,
) -> i32 {
    let from = unsafe { read_str(from_ptr, from_len) };
    let fp = unsafe { read_str(fp_ptr, fp_len) };
    let to = unsafe { read_str(to_ptr, to_len) };
    let tp = unsafe { read_str(tp_ptr, tp_len) };
    let mode = unsafe { read_str(mode_ptr, mode_len) };
    let allowed = unsafe { read_str(all_ptr, all_len) };
    let json = with_v2(|e| match e.connect_ports(from, fp, to, tp, mode, vlan, allowed) {
        Ok(id) => format!(
            "{{\"ok\":true,\"engine\":\"rust-wasm\",\"contractVersion\":{},\"linkId\":{},\"state\":{}}}",
            engine_v2::CONTRACT_VERSION,
            json_escape(&id),
            e.state_json()
        ),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_set_link_cfg(
    id_ptr: *const u8, id_len: usize,
    mode_ptr: *const u8, mode_len: usize,
    vlan: u16,
    all_ptr: *const u8, all_len: usize,
    up: u32,
) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let mode = unsafe { read_str(mode_ptr, mode_len) };
    let allowed = unsafe { read_str(all_ptr, all_len) };
    let json = with_v2(|e| match e.set_link_cfg(id, mode, vlan, allowed, up != 0) {
        Ok(()) => e.state_json(),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_disconnect_link(id_ptr: *const u8, id_len: usize) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let json = with_v2(|e| match e.disconnect_link(id) {
        Ok(()) => e.state_json(),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_set_router_iface(
    node_ptr: *const u8, node_len: usize,
    if_ptr: *const u8, if_len: usize,
    ip_ptr: *const u8, ip_len: usize,
    prefix: u8,
    up: u32,
) -> i32 {
    let node_id = unsafe { read_str(node_ptr, node_len) };
    let iface_id = unsafe { read_str(if_ptr, if_len) };
    let ip = unsafe { read_str(ip_ptr, ip_len) };
    let json = with_v2(|e| match e.set_router_iface(node_id, iface_id, ip, prefix, up != 0) {
        Ok(()) => e.state_json(),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_add_static_route(
    node_ptr: *const u8, node_len: usize,
    dst_ptr: *const u8, dst_len: usize,
    prefix: u8,
    nh_ptr: *const u8, nh_len: usize,
) -> i32 {
    let node_id = unsafe { read_str(node_ptr, node_len) };
    let dst = unsafe { read_str(dst_ptr, dst_len) };
    let nh = unsafe { read_str(nh_ptr, nh_len) };
    let json = with_v2(|e| match e.add_static_route(node_id, dst, prefix, nh) {
        Ok(()) => e.state_json(),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_remove_static_route(
    node_ptr: *const u8, node_len: usize,
    route_idx: u32,
) -> i32 {
    let node_id = unsafe { read_str(node_ptr, node_len) };
    let json = with_v2(|e| match e.remove_static_route(node_id, route_idx as usize) {
        Ok(()) => e.state_json(),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_clear_router_routes(node_ptr: *const u8, node_len: usize) -> i32 {
    let node_id = unsafe { read_str(node_ptr, node_len) };
    let json = with_v2(|e| {
        e.clear_router_routes(node_id);
        e.state_json()
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_set_dhcp(
    node_ptr: *const u8, node_len: usize,
    enabled: u32,
    ps_ptr: *const u8, ps_len: usize,
    pe_ptr: *const u8, pe_len: usize,
    prefix: u8,
    gw_ptr: *const u8, gw_len: usize,
    dns_ptr: *const u8, dns_len: usize,
) -> i32 {
    let node_id = unsafe { read_str(node_ptr, node_len) };
    let ps = unsafe { read_str(ps_ptr, ps_len) };
    let pe = unsafe { read_str(pe_ptr, pe_len) };
    let gw = unsafe { read_str(gw_ptr, gw_len) };
    let dns = unsafe { read_str(dns_ptr, dns_len) };
    let json = with_v2(|e| match e.set_dhcp(node_id, enabled != 0, ps, pe, prefix, gw, dns) {
        Ok(()) => e.state_json(),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_set_dns_record(
    node_ptr: *const u8, node_len: usize,
    host_ptr: *const u8, host_len: usize,
    ip_ptr: *const u8, ip_len: usize,
) -> i32 {
    let node_id = unsafe { read_str(node_ptr, node_len) };
    let host = unsafe { read_str(host_ptr, host_len) };
    let ip = unsafe { read_str(ip_ptr, ip_len) };
    let json = with_v2(|e| match e.set_dns_record(node_id, host, ip) {
        Ok(()) => e.state_json(),
        Err(msg) => v2_err(&msg),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_ping(
    src_ptr: *const u8, src_len: usize,
    dst_ptr: *const u8, dst_len: usize,
    record_ev: u32,
) -> i32 {
    let src = unsafe { read_str(src_ptr, src_len) };
    let dst = unsafe { read_str(dst_ptr, dst_len) };
    let json = with_v2(|e| {
        let (reached, summary) = e.ping_ipv4(src, dst, record_ev != 0);
        format!(
            "{{\"ok\":{},\"reached\":{},\"engine\":\"rust-wasm\",\"contractVersion\":{},\"summary\":{},\"state\":{}}}",
            if reached { "true" } else { "false" },
            if reached { "true" } else { "false" },
            engine_v2::CONTRACT_VERSION,
            json_escape(&summary),
            e.state_json()
        )
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_ping6(
    src_ptr: *const u8, src_len: usize,
    dst_ptr: *const u8, dst_len: usize,
    record_ev: u32,
) -> i32 {
    let src = unsafe { read_str(src_ptr, src_len) };
    let dst = unsafe { read_str(dst_ptr, dst_len) };
    let json = with_v2(|e| {
        let (reached, summary) = e.ping_ipv6(src, dst, record_ev != 0);
        format!(
            "{{\"ok\":{},\"reached\":{},\"engine\":\"rust-wasm\",\"contractVersion\":{},\"summary\":{},\"state\":{}}}",
            if reached { "true" } else { "false" },
            if reached { "true" } else { "false" },
            engine_v2::CONTRACT_VERSION,
            json_escape(&summary),
            e.state_json()
        )
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_dhcp_renew(
    cli_ptr: *const u8, cli_len: usize,
    record_ev: u32,
) -> i32 {
    let cli = unsafe { read_str(cli_ptr, cli_len) };
    let json = with_v2(|e| match e.dhcp_renew(cli, record_ev != 0) {
        Ok(ip) => format!(
            "{{\"ok\":true,\"engine\":\"rust-wasm\",\"contractVersion\":{},\"ip\":{},\"state\":{}}}",
            engine_v2::CONTRACT_VERSION,
            json_escape(&ip),
            e.state_json()
        ),
        Err(msg) => format!(
            "{{\"ok\":false,\"engine\":\"rust-wasm\",\"contractVersion\":{},\"error\":{},\"state\":{}}}",
            engine_v2::CONTRACT_VERSION,
            json_escape(&msg),
            e.state_json()
        ),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_resolve_dns(
    cli_ptr: *const u8, cli_len: usize,
    host_ptr: *const u8, host_len: usize,
    record_ev: u32,
) -> i32 {
    let cli = unsafe { read_str(cli_ptr, cli_len) };
    let host = unsafe { read_str(host_ptr, host_len) };
    let json = with_v2(|e| match e.resolve_dns(cli, host, record_ev != 0) {
        Ok(ip) => format!(
            "{{\"ok\":true,\"engine\":\"rust-wasm\",\"contractVersion\":{},\"ip\":{},\"state\":{}}}",
            engine_v2::CONTRACT_VERSION,
            json_escape(&ip),
            e.state_json()
        ),
        Err((code, msg)) => format!(
            "{{\"ok\":false,\"engine\":\"rust-wasm\",\"contractVersion\":{},\"code\":{},\"error\":{},\"state\":{}}}",
            engine_v2::CONTRACT_VERSION,
            json_escape(code),
            json_escape(&msg),
            e.state_json()
        ),
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_reset_sim(clear_caches: u32) -> i32 {
    let json = with_v2(|e| {
        e.reset_sim(clear_caches != 0);
        e.state_json()
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_clear_links() -> i32 {
    let json = with_v2(|e| {
        e.clear_links();
        e.state_json()
    });
    set_last(json)
}

#[no_mangle]
pub extern "C" fn redes_v2_restore_node(
    id_ptr: *const u8, id_len: usize,
    kind_ptr: *const u8, kind_len: usize,
    lbl_ptr: *const u8, lbl_len: usize,
    ip_ptr: *const u8, ip_len: usize,
    prefix: u8,
    gw_ptr: *const u8, gw_len: usize,
    dns_ptr: *const u8, dns_len: usize,
    src_ptr: *const u8, src_len: usize,
    v6_ptr: *const u8, v6_len: usize,
    vlan: u16, x: i32, y: i32,
) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let kind = unsafe { read_str(kind_ptr, kind_len) };
    let lbl = unsafe { read_str(lbl_ptr, lbl_len) };
    let ip = unsafe { read_str(ip_ptr, ip_len) };
    let gw = unsafe { read_str(gw_ptr, gw_len) };
    let dns = unsafe { read_str(dns_ptr, dns_len) };
    let ip_src = unsafe { read_str(src_ptr, src_len) };
    let v6 = unsafe { read_str(v6_ptr, v6_len) };
    with_v2(|e| e.restore_node(id, kind, lbl, ip, prefix, gw, dns, ip_src, v6, vlan, x, y));
    set_last("{\"ok\":true}".into())
}

#[no_mangle]
pub extern "C" fn redes_v2_restore_link(
    id_ptr: *const u8, id_len: usize,
    from_ptr: *const u8, from_len: usize,
    to_ptr: *const u8, to_len: usize,
    fp_ptr: *const u8, fp_len: usize,
    tp_ptr: *const u8, tp_len: usize,
    mode_ptr: *const u8, mode_len: usize,
    vlan: u16,
    all_ptr: *const u8, all_len: usize,
    up: u32,
) -> i32 {
    let id = unsafe { read_str(id_ptr, id_len) };
    let from = unsafe { read_str(from_ptr, from_len) };
    let to = unsafe { read_str(to_ptr, to_len) };
    let fp = unsafe { read_str(fp_ptr, fp_len) };
    let tp = unsafe { read_str(tp_ptr, tp_len) };
    let mode = unsafe { read_str(mode_ptr, mode_len) };
    let allowed = unsafe { read_str(all_ptr, all_len) };
    with_v2(|e| e.restore_link(id, from, to, fp, tp, mode, vlan, allowed, up != 0));
    set_last("{\"ok\":true}".into())
}

#[no_mangle]
pub extern "C" fn redes_v2_clear_evidence() -> i32 {
    with_v2(|e| e.clear_evidence());
    set_last("{\"ok\":true}".into())
}

#[no_mangle]
pub extern "C" fn redes_v2_restore_evidence(
    kind_ptr: *const u8, kind_len: usize,
    src_ptr: *const u8, src_len: usize,
    dst_ptr: *const u8, dst_len: usize,
    host_ptr: *const u8, host_len: usize,
    ok: u32, has_arp: u32, cache_hit: u32, topology_rev: u32,
    cmd_ptr: *const u8, cmd_len: usize,
) -> i32 {
    let kind = unsafe { read_str(kind_ptr, kind_len) };
    let src = unsafe { read_str(src_ptr, src_len) };
    let dst = unsafe { read_str(dst_ptr, dst_len) };
    let host = unsafe { read_str(host_ptr, host_len) };
    let cmd = unsafe { read_str(cmd_ptr, cmd_len) };
    with_v2(|e| e.restore_evidence(kind, src, dst, host, ok != 0, has_arp != 0, cache_hit != 0, topology_rev, cmd));
    set_last("{\"ok\":true}".into())
}

#[no_mangle]
pub extern "C" fn redes_v2_evaluate(
    ia_ptr: *const u8, ia_len: usize,
    ib_ptr: *const u8, ib_len: usize,
) -> i32 {
    let ia = unsafe { read_str(ia_ptr, ia_len) };
    let ib = unsafe { read_str(ib_ptr, ib_len) };
    let json = with_v2(|e| e.evaluate_json(ia, ib));
    set_last(json)
}

// ---------------------------------------------------------------------------
// Pruebas unitarias Rust
// ---------------------------------------------------------------------------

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

    #[test]
    fn free_lab_full_lan_arp_icmp_busy_port_and_disconnect() {
        let mut eng = LanEngine::new();
        let pc1 = eng.create_device("pc", "PC-1", 20, 40).unwrap();
        let sw0 = eng.create_device("switch", "Switch-0", 50, 40).unwrap();
        let pc2 = eng.create_device("pc", "PC-2", 80, 40).unwrap();

        let l1 = eng.connect_ports(&pc1.id, "FastEthernet0", &sw0.id, "FastEthernet0/1", "ethernet").unwrap();
        let _l2 = eng.connect_ports(&pc2.id, "FastEthernet0", &sw0.id, "FastEthernet0/2", "ethernet").unwrap();

        // Puerto ocupado debe fallar sin alterar enlaces
        let busy = eng.connect_ports(&pc1.id, "FastEthernet0", &sw0.id, "FastEthernet0/3", "ethernet");
        assert!(busy.is_err());
        assert_eq!(busy.unwrap_err().0, "PORT_BUSY");
        assert_eq!(eng.links.len(), 2);

        // Asignar IPv4
        eng.set_ipv4(&pc1.id, "192.168.1.10", 24, "").unwrap();
        eng.set_ipv4(&pc2.id, "192.168.1.20", 24, "").unwrap();

        // Primer ping: emite ARP_REQUEST, MAC_LEARN, ARP_REPLY e ICMP
        let r1 = eng.simulate_ping(&pc1.id, &pc2.id);
        assert!(r1.contains("\"reached\":true"), "ping 1 failed: {}", r1);
        assert!(r1.contains("ARP_REQUEST"));
        assert!(r1.contains("ARP_REPLY"));
        assert!(r1.contains("MAC_LEARN"));
        assert!(r1.contains("ICMP_ECHO_REQUEST"));
        assert!(r1.contains("ICMP_ECHO_REPLY"));

        // Segundo ping: usa caché ARP
        let r2 = eng.simulate_ping(&pc1.id, &pc2.id);
        assert!(r2.contains("\"reached\":true"));
        assert!(r2.contains("ARP_CACHE_HIT"));
        assert!(!r2.contains("ARP_REQUEST"));

        // Renombrar y mover NO rompen enlaces
        eng.rename_device(&pc1.id, "Equipo-A").unwrap();
        eng.move_device(&pc1.id, 15, 55).unwrap();
        let r3 = eng.simulate_ping(&pc1.id, &pc2.id);
        assert!(r3.contains("\"reached\":true"));

        // Desconectar enlace -> ping falla con NO_PATH
        eng.disconnect_link(&l1.id).unwrap();
        let r4 = eng.simulate_ping(&pc1.id, &pc2.id);
        assert!(r4.contains("\"reached\":false"));
        assert!(r4.contains("NO_PATH"));
    }

    #[test]
    fn incompatible_media_rejected() {
        let mut eng = LanEngine::new();
        let pc1 = eng.create_device("pc", "PC-1", 10, 10).unwrap();
        let sw0 = eng.create_device("switch", "Switch-0", 50, 10).unwrap();
        let err = eng.connect_ports(&pc1.id, "RS232", &sw0.id, "FastEthernet0/1", "ethernet");
        assert!(err.is_err());
        assert_eq!(err.unwrap_err().0, "MEDIA_INCOMPATIBLE");
    }
}
