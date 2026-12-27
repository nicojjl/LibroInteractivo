//! Motor determinista y evaluador compartido v2 (M01–M08 + M08 A/B) en Rust puro.
//! Cero dependencias externas. Contrato versionado `contractVersion = 2`.
//!
//! Garantías:
//! - Rúbrica estándar: 40 funcionamiento / 30 restricciones / 30 evidencias (20 práctica + 10 interpretación).
//! - Evaluación no destructiva: clona el estado antes de ejecutar sondas internas.
//! - Evidencia práctica vinculada a `topologyRev`: cualquier mutación relevante la invalida.
//! - Estados explícitos: `Completado`, `Pendiente` y `Bloqueado` (con `blockedBy` y `target`).

use std::collections::{BTreeMap, BTreeSet, VecDeque};
use crate::{expand_ipv6, format_ipv4, ipv4_info, json_escape, parse_ipv4, same_ipv6, same_ipv6_prefix64, same_subnet, subnet_inside, subnets_overlap};

pub const CONTRACT_VERSION: u32 = 2;

#[derive(Debug, Clone)]
pub struct RouterIface {
    pub id: String,
    pub name: String,
    pub ip: String,
    pub prefix: u8,
    pub up: bool,
}

#[derive(Debug, Clone)]
pub struct StaticRoute {
    pub dst: String,
    pub prefix: u8,
    pub next_hop: String,
}

#[derive(Debug, Clone)]
pub struct DhcpConfig {
    pub enabled: bool,
    pub pool_start: String,
    pub pool_end: String,
    pub prefix: u8,
    pub gateway: String,
    pub dns: String,
    pub leases: BTreeMap<String, String>, // node_id -> ip
}

impl Default for DhcpConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            pool_start: String::new(),
            pool_end: String::new(),
            prefix: 24,
            gateway: String::new(),
            dns: String::new(),
            leases: BTreeMap::new(),
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct DnsConfig {
    pub enabled: bool,
    pub records: BTreeMap<String, String>, // host -> ip
}

#[derive(Debug, Clone)]
pub struct DeviceV2 {
    pub id: String,
    pub kind: String, // "pc" | "switch" | "router" | "server"
    pub label: String,
    pub mac: String,
    pub ip: String,
    pub prefix: u8,
    pub gateway: String,
    pub dns: String,
    pub ip_source: String, // "static" | "dhcp"
    pub ipv6: String,
    pub vlan: u16,
    pub x: i32,
    pub y: i32,
    pub interfaces: Vec<RouterIface>,
    pub static_routes: Vec<StaticRoute>,
    pub dhcp: Option<DhcpConfig>,
    pub dns_cfg: Option<DnsConfig>,
    pub arp_cache: BTreeMap<String, String>, // ip -> mac
    pub mac_table: BTreeMap<String, String>, // mac -> port_id
}

#[derive(Debug, Clone)]
pub struct LinkV2 {
    pub id: String,
    pub from: String,
    pub to: String,
    pub from_port: String,
    pub to_port: String,
    pub mode: String, // "access" | "trunk"
    pub vlan: u16,
    pub allowed_vlans: Vec<u16>,
    pub up: bool,
}

#[derive(Debug, Clone)]
pub struct EvEvent {
    pub step: u32,
    pub proto: String,
    pub kind: String,
    pub from: String,
    pub to: String,
    pub link_id: String,
    pub reason: String,
    pub vlan: u16,
    pub ttl: u8,
}

#[derive(Debug, Clone)]
pub struct EvidenceEntry {
    pub kind: String, // "ping" | "ping6" | "dhcp" | "dns"
    pub src_id: String,
    pub dst_id: String,
    pub host: String,
    pub ok: bool,
    pub has_arp: bool,
    pub cache_hit: bool,
    pub topology_rev: u32,
    pub cmd: String,
}

#[derive(Debug, Clone)]
pub struct EvalCheck {
    pub id: String,
    pub section: &'static str,
    pub group: &'static str,
    pub status: &'static str, // "completed" | "pending" | "blocked"
    pub ok: bool,
    pub points: u32,
    pub max: u32,
    pub label: String,
    pub reason: String,
    pub target: String,
    pub blocked_by: String,
    pub hint: String,
}

impl EvalCheck {
    fn status_label(&self) -> &'static str {
        match self.status {
            "completed" => "Completado",
            "blocked" => "Bloqueado",
            _ => "Pendiente",
        }
    }

    fn to_json(&self) -> String {
        format!(
            "{{\"id\":{},\"section\":{},\"group\":{},\"status\":{},\"statusLabel\":{},\"ok\":{},\"points\":{},\"max\":{},\"label\":{},\"reason\":{},\"detail\":{},\"target\":{},\"blockedBy\":{},\"hint\":{}}}",
            json_escape(&self.id),
            json_escape(self.section),
            json_escape(self.group),
            json_escape(self.status),
            json_escape(self.status_label()),
            if self.ok { "true" } else { "false" },
            self.points,
            self.max,
            json_escape(&self.label),
            json_escape(&self.reason),
            json_escape(&self.reason),
            json_escape(&self.target),
            json_escape(&self.blocked_by),
            json_escape(&self.hint)
        )
    }
}

fn chk_ok(id: &str, section: &'static str, group: &'static str, max: u32, label: &str, reason: &str, target: &str) -> EvalCheck {
    EvalCheck {
        id: id.into(), section, group, status: "completed", ok: true, points: max, max,
        label: label.into(), reason: reason.into(), target: target.into(), blocked_by: String::new(), hint: String::new(),
    }
}

fn chk_pend(id: &str, section: &'static str, group: &'static str, max: u32, label: &str, reason: &str, target: &str, hint: &str) -> EvalCheck {
    EvalCheck {
        id: id.into(), section, group, status: "pending", ok: false, points: 0, max,
        label: label.into(), reason: reason.into(), target: target.into(), blocked_by: String::new(), hint: hint.into(),
    }
}

fn chk_blk(id: &str, section: &'static str, group: &'static str, max: u32, label: &str, reason: &str, target: &str, blocked_by: &str, hint: &str) -> EvalCheck {
    EvalCheck {
        id: id.into(), section, group, status: "blocked", ok: false, points: 0, max,
        label: label.into(), reason: reason.into(), target: target.into(), blocked_by: blocked_by.into(), hint: hint.into(),
    }
}

#[derive(Debug, Clone)]
pub struct LabEngineV2 {
    pub module_id: String,
    pub variant_id: String,
    pub topology_rev: u32,
    pub next_mac: u32,
    pub next_link: u32,
    pub nodes: Vec<DeviceV2>,
    pub links: Vec<LinkV2>,
    pub events: Vec<EvEvent>,
    pub evidence_log: Vec<EvidenceEntry>,
    pub last_summary: String,
    pub last_status: String, // "idle" | "done" | "error"
    pub last_src: String,
    pub last_dst: String,
}

impl Default for LabEngineV2 {
    fn default() -> Self {
        Self::new()
    }
}

fn make_dev(id: &str, kind: &str, label: &str, mac: &str, x: i32, y: i32) -> DeviceV2 {
    DeviceV2 {
        id: id.into(),
        kind: kind.into(),
        label: label.into(),
        mac: mac.into(),
        ip: String::new(),
        prefix: 24,
        gateway: String::new(),
        dns: String::new(),
        ip_source: "static".into(),
        ipv6: String::new(),
        vlan: 1,
        x,
        y,
        interfaces: Vec::new(),
        static_routes: Vec::new(),
        dhcp: None,
        dns_cfg: None,
        arp_cache: BTreeMap::new(),
        mac_table: BTreeMap::new(),
    }
}

fn make_link(id: &str, from: &str, to: &str, fp: &str, tp: &str, mode: &str, vlan: u16, allowed: Vec<u16>) -> LinkV2 {
    LinkV2 {
        id: id.into(),
        from: from.into(),
        to: to.into(),
        from_port: fp.into(),
        to_port: tp.into(),
        mode: mode.into(),
        vlan,
        allowed_vlans: allowed,
        up: true,
    }
}

impl LabEngineV2 {
    pub fn new() -> Self {
        Self {
            module_id: String::new(),
            variant_id: "A".into(),
            topology_rev: 1,
            next_mac: 20,
            next_link: 20,
            nodes: Vec::new(),
            links: Vec::new(),
            events: Vec::new(),
            evidence_log: Vec::new(),
            last_summary: "Sin simulación ejecutada.".into(),
            last_status: "idle".into(),
            last_src: String::new(),
            last_dst: String::new(),
        }
    }

    pub fn bump_rev(&mut self) {
        self.topology_rev += 1;
        for n in &mut self.nodes {
            n.arp_cache.clear();
            n.mac_table.clear();
        }
    }

    pub fn node_idx(&self, id: &str) -> Option<usize> {
        self.nodes.iter().position(|n| n.id == id)
    }

    pub fn find_node(&self, id: &str) -> Option<&DeviceV2> {
        self.nodes.iter().find(|n| n.id == id)
    }

    pub fn find_link(&self, id: &str) -> Option<&LinkV2> {
        self.links.iter().find(|l| l.id == id)
    }

    pub fn load_lab(&mut self, module_id: &str, variant_id: &str) -> Result<(), String> {
        *self = Self::new();
        self.module_id = module_id.trim().to_string();
        self.variant_id = if variant_id.trim().is_empty() { "A".into() } else { variant_id.trim().to_ascii_uppercase() };
        match self.module_id.as_str() {
            "redes-m01" => {
                let mut p1 = make_dev("pc-1", "pc", "PC-1", "02:00:00:00:01:01", 18, 30);
                p1.ip = "192.168.10.10".into();
                let sw = make_dev("sw-0", "switch", "Switch-0", "02:00:00:00:01:00", 50, 50);
                let mut p2 = make_dev("pc-2", "pc", "PC-2", "02:00:00:00:01:02", 82, 30);
                p2.ip = "192.168.20.20".into();
                let p3 = make_dev("pc-3", "pc", "PC-3", "02:00:00:00:01:03", 82, 74);
                self.nodes = vec![p1, sw, p2, p3];
                self.links = vec![
                    make_link("lnk-1", "pc-1", "sw-0", "Fa0/1", "Fa0/1", "access", 1, vec![]),
                    make_link("lnk-2", "sw-0", "pc-2", "Fa0/2", "Fa0/2", "access", 1, vec![]),
                ];
            }
            "redes-m02" => {
                let mut p1 = make_dev("pc-1", "pc", "PC-1", "02:00:00:00:02:01", 18, 50);
                p1.ip = "192.168.1.10".into();
                let sw = make_dev("sw-0", "switch", "Switch-0", "02:00:00:00:02:00", 50, 50);
                let mut p2 = make_dev("pc-2", "pc", "PC-2", "02:00:00:00:02:02", 82, 50);
                p2.ip = "192.168.1.20".into();
                self.nodes = vec![p1, sw, p2];
                self.links = vec![
                    make_link("lnk-1", "pc-1", "sw-0", "Fa0/1", "Fa0/1", "access", 1, vec![]),
                ];
            }
            "redes-m03" => {
                let mut a1 = make_dev("pc-a1", "pc", "PC-A1", "02:00:00:00:03:01", 14, 28); a1.ip = "10.20.0.10".into();
                let swa = make_dev("sw-a", "switch", "SW-LabA", "02:00:00:00:03:10", 36, 50);
                let mut a2 = make_dev("pc-a2", "pc", "PC-A2", "02:00:00:00:03:02", 14, 72); a2.ip = "10.20.0.20".into();
                let mut b1 = make_dev("pc-b1", "pc", "PC-B1", "02:00:00:00:03:03", 86, 28); b1.ip = "10.20.0.30".into();
                let swb = make_dev("sw-b", "switch", "SW-LabB", "02:00:00:00:03:20", 64, 50);
                let mut b2 = make_dev("pc-b2", "pc", "PC-B2", "02:00:00:00:03:04", 86, 72); b2.ip = "10.20.0.40".into();
                self.nodes = vec![a1, swa, a2, b1, swb, b2];
                self.links = vec![
                    make_link("lnk-a1", "pc-a1", "sw-a", "Fa0/1", "Fa0/1", "access", 1, vec![]),
                    make_link("lnk-a2", "pc-a2", "sw-a", "Fa0/1", "Fa0/2", "access", 1, vec![]),
                    make_link("lnk-b1", "pc-b1", "sw-b", "Fa0/1", "Fa0/1", "access", 1, vec![]),
                    make_link("lnk-b2", "pc-b2", "sw-b", "Fa0/1", "Fa0/2", "access", 1, vec![]),
                ];
            }
            "redes-m04" => {
                let mut pn = make_dev("pc-norte", "pc", "PC-Norte", "02:00:00:00:04:01", 10, 50);
                pn.ip = "192.168.1.10".into(); pn.gateway = "192.168.1.1".into();
                let swn = make_dev("sw-norte", "switch", "SW-Norte", "02:00:00:00:04:10", 24, 50);
                let mut rn = make_dev("r-norte", "router", "R-Norte", "02:00:00:00:04:20", 40, 50);
                rn.interfaces = vec![
                    RouterIface { id: "gi0".into(), name: "Gi0/0".into(), ip: "192.168.1.1".into(), prefix: 24, up: true },
                    RouterIface { id: "gi1".into(), name: "Gi0/1".into(), ip: "10.0.0.1".into(), prefix: 30, up: true },
                ];
                let mut rs = make_dev("r-sur", "router", "R-Sur", "02:00:00:00:04:30", 60, 50);
                rs.interfaces = vec![
                    RouterIface { id: "gi0".into(), name: "Gi0/0".into(), ip: "192.168.2.1".into(), prefix: 24, up: true },
                    RouterIface { id: "gi1".into(), name: "Gi0/1".into(), ip: "10.0.0.2".into(), prefix: 30, up: false },
                ];
                let sws = make_dev("sw-sur", "switch", "SW-Sur", "02:00:00:00:04:40", 76, 50);
                let mut ps = make_dev("pc-sur", "pc", "PC-Sur", "02:00:00:00:04:02", 90, 50);
                ps.ip = "192.168.2.10".into(); ps.gateway = "192.168.2.1".into();
                self.nodes = vec![pn, swn, rn, rs, sws, ps];
                self.links = vec![
                    make_link("l1", "pc-norte", "sw-norte", "Fa0/1", "Fa0/1", "access", 1, vec![]),
                    make_link("l2", "sw-norte", "r-norte", "Fa0/2", "Gi0/0", "access", 1, vec![]),
                    make_link("l3", "r-norte", "r-sur", "Gi0/1", "Gi0/1", "access", 1, vec![]),
                    make_link("l4", "r-sur", "sw-sur", "Gi0/0", "Fa0/2", "access", 1, vec![]),
                    make_link("l5", "sw-sur", "pc-sur", "Fa0/1", "Fa0/1", "access", 1, vec![]),
                ];
            }
            "redes-m05" => {
                let mut v10a = make_dev("pc-v10-a", "pc", "PC-V10-A", "02:00:00:00:05:11", 12, 26); v10a.ip = "192.168.50.10".into(); v10a.vlan = 10;
                let mut v20a = make_dev("pc-v20-a", "pc", "PC-V20-A", "02:00:00:00:05:21", 12, 74); v20a.ip = "192.168.50.20".into(); v20a.vlan = 20;
                let sw1 = make_dev("sw-1", "switch", "SW-1", "02:00:00:00:05:01", 36, 50);
                let sw2 = make_dev("sw-2", "switch", "SW-2", "02:00:00:00:05:02", 64, 50);
                let mut v10b = make_dev("pc-v10-b", "pc", "PC-V10-B", "02:00:00:00:05:12", 88, 26); v10b.ip = "192.168.50.11".into(); v10b.vlan = 1;
                let mut v20b = make_dev("pc-v20-b", "pc", "PC-V20-B", "02:00:00:00:05:22", 88, 74); v20b.ip = "192.168.50.21".into(); v20b.vlan = 20;
                self.nodes = vec![v10a, v20a, sw1, sw2, v10b, v20b];
                self.links = vec![
                    make_link("l-v10-a", "pc-v10-a", "sw-1", "Fa0/1", "Fa0/1", "access", 10, vec![]),
                    make_link("l-v20-a", "pc-v20-a", "sw-1", "Fa0/1", "Fa0/2", "access", 20, vec![]),
                    make_link("lnk-trunk", "sw-1", "sw-2", "Gi0/1", "Gi0/1", "trunk", 1, vec![10]),
                    make_link("l-v10-b", "sw-2", "pc-v10-b", "Fa0/1", "Fa0/1", "access", 1, vec![]),
                    make_link("l-v20-b", "sw-2", "pc-v20-b", "Fa0/2", "Fa0/1", "access", 20, vec![]),
                ];
            }
            "redes-m06" => {
                let c1 = make_dev("pc-c1", "pc", "PC-C1", "02:00:00:00:06:01", 16, 28);
                let c2 = make_dev("pc-c2", "pc", "PC-C2", "02:00:00:00:06:02", 16, 72);
                let sw = make_dev("sw-0", "switch", "Switch-0", "02:00:00:00:06:00", 50, 50);
                let mut srv = make_dev("srv-1", "server", "SRV-1", "02:00:00:00:06:10", 84, 50);
                srv.ip = "192.168.30.10".into(); srv.gateway = "192.168.30.1".into();
                srv.dhcp = Some(DhcpConfig {
                    enabled: false,
                    pool_start: "192.168.30.100".into(),
                    pool_end: "192.168.30.120".into(),
                    prefix: 24,
                    gateway: "192.168.30.1".into(),
                    dns: "192.168.30.10".into(),
                    leases: BTreeMap::new(),
                });
                srv.dns_cfg = Some(DnsConfig { enabled: true, records: BTreeMap::new() });
                self.nodes = vec![c1, c2, sw, srv];
                self.links = vec![
                    make_link("l-c1", "pc-c1", "sw-0", "Fa0/1", "Fa0/1", "access", 1, vec![]),
                    make_link("l-c2", "pc-c2", "sw-0", "Fa0/1", "Fa0/2", "access", 1, vec![]),
                    make_link("l-srv", "sw-0", "srv-1", "Fa0/3", "Fa0/1", "access", 1, vec![]),
                ];
            }
            "redes-m07" => {
                let mut p1 = make_dev("pc-1", "pc", "PC-1", "02:00:00:00:07:01", 18, 50);
                p1.ip = "192.168.10.10".into(); p1.ipv6 = "2001:db8:10::10".into();
                let sw = make_dev("sw-0", "switch", "Switch-0", "02:00:00:00:07:00", 50, 50);
                let mut p2 = make_dev("pc-2", "pc", "PC-2", "02:00:00:00:07:02", 82, 50);
                p2.ip = "192.168.10.20".into(); p2.ipv6 = "2001:0db8:0010:0000:0000:0000:0000:0010".into();
                self.nodes = vec![p1, sw, p2];
                self.links = vec![
                    make_link("l1", "pc-1", "sw-0", "Fa0/1", "Fa0/1", "access", 1, vec![]),
                    make_link("l2", "sw-0", "pc-2", "Fa0/2", "Fa0/1", "access", 1, vec![]),
                ];
            }
            "redes-m08" => {
                let is_b = self.variant_id == "B";
                let mut adm1 = make_dev("pc-adm1", "pc", "PC-Adm1", "02:00:00:00:08:11", 14, 28);
                adm1.ip = "192.168.10.11".into(); adm1.gateway = "192.168.10.1".into();
                adm1.dns = if is_b { "192.168.99.99".into() } else { "192.168.10.5".into() };
                adm1.vlan = 10;
                let mut vis1 = make_dev("pc-vis1", "pc", "PC-Vis1", "02:00:00:00:08:21", 14, 72);
                vis1.ip = "192.168.20.11".into(); vis1.vlan = 20;
                let sw1 = make_dev("sw-1", "switch", "SW-1", "02:00:00:00:08:01", 38, 50);
                let sw2 = make_dev("sw-2", "switch", "SW-2", "02:00:00:00:08:02", 62, 50);
                let mut adm2 = make_dev("pc-adm2", "pc", "PC-Adm2", "02:00:00:00:08:12", 86, 28);
                adm2.ip = if is_b { "192.168.10.99".into() } else { String::new() };
                adm2.vlan = if is_b { 1 } else { 10 };
                let mut srv = make_dev("srv-ofi", "server", "SRV-Oficina", "02:00:00:00:08:50", 86, 72);
                srv.ip = "192.168.10.5".into(); srv.gateway = "192.168.10.1".into(); srv.vlan = 10;
                srv.dhcp = Some(DhcpConfig {
                    enabled: is_b,
                    pool_start: "192.168.10.100".into(),
                    pool_end: "192.168.10.120".into(),
                    prefix: 24,
                    gateway: "192.168.10.1".into(),
                    dns: "192.168.10.5".into(),
                    leases: BTreeMap::new(),
                });
                srv.dns_cfg = Some(DnsConfig { enabled: true, records: BTreeMap::new() });
                self.nodes = vec![adm1, vis1, sw1, sw2, adm2, srv];
                self.links = vec![
                    make_link("l-a1", "pc-adm1", "sw-1", "Fa0/1", "Fa0/1", "access", 10, vec![]),
                    make_link("l-v1", "pc-vis1", "sw-1", "Fa0/1", "Fa0/2", "access", 20, vec![]),
                    make_link("lnk-trunk", "sw-1", "sw-2", "Gi0/1", "Gi0/1", "trunk", 1, if is_b { vec![10, 20] } else { vec![20] }),
                    make_link("l-a2", "sw-2", "pc-adm2", "Fa0/1", "Fa0/1", "access", if is_b { 1 } else { 10 }, vec![]),
                    make_link("l-srv", "sw-2", "srv-ofi", "Fa0/2", "Fa0/1", "access", 10, vec![]),
                ];
            }
            other => return Err(format!("Módulo no soportado: {}", other)),
        }
        Ok(())
    }

    /// VLAN efectiva de un host según el puerto de acceso conectado (o 1 si no tiene enlace).
    pub fn node_vlan(&self, node_id: &str) -> u16 {
        for l in &self.links {
            if l.up && l.mode == "access" && (l.from == node_id || l.to == node_id) {
                return l.vlan;
            }
        }
        self.find_node(node_id).map(|n| n.vlan).unwrap_or(1)
    }

    /// Comprueba si existe un camino Ethernet activo de capa 2 respetando VLAN y troncales.
    pub fn find_l2_path(&self, src_id: &str, dst_id: &str, vlan: u16) -> Option<Vec<(String, String)>> {
        if src_id == dst_id {
            return Some(vec![]);
        }
        let mut q = VecDeque::new();
        let mut visited: BTreeMap<String, (String, String)> = BTreeMap::new();
        q.push_back(src_id.to_string());
        visited.insert(src_id.to_string(), (String::new(), String::new()));

        while let Some(curr) = q.pop_front() {
            if curr == dst_id {
                break;
            }
            let curr_is_router = self.find_node(&curr).map(|n| n.kind == "router").unwrap_or(false);
            if curr != src_id && curr_is_router {
                continue; // Un router separa dominios de broadcast L2
            }
            for l in &self.links {
                if !l.up {
                    continue;
                }
                let allowed = if l.mode == "trunk" {
                    l.allowed_vlans.contains(&vlan)
                } else {
                    l.vlan == vlan
                };
                if !allowed {
                    continue;
                }
                let next = if l.from == curr {
                    &l.to
                } else if l.to == curr {
                    &l.from
                } else {
                    continue;
                };
                if !visited.contains_key(next) {
                    visited.insert(next.clone(), (curr.clone(), l.id.clone()));
                    q.push_back(next.clone());
                }
            }
        }
        if !visited.contains_key(dst_id) {
            return None;
        }
        let mut hops = Vec::new();
        let mut cur = dst_id.to_string();
        while cur != src_id {
            let (prev, lid) = visited[&cur].clone();
            hops.push((prev.clone(), lid));
            cur = prev;
        }
        hops.reverse();
        Some(hops)
    }

    fn connected_router_for_host(&self, host_id: &str) -> Option<(String, String)> {
        let host = self.find_node(host_id)?;
        if host.gateway.is_empty() {
            return None;
        }
        let vlan = self.node_vlan(host_id);
        for n in &self.nodes {
            if n.kind != "router" {
                continue;
            }
            for iface in &n.interfaces {
                if iface.up && iface.ip == host.gateway && self.find_l2_path(host_id, &n.id, vlan).is_some() {
                    return Some((n.id.clone(), iface.name.clone()));
                }
            }
        }
        None
    }

    /// Longest Prefix Match (LPM) para una IP destino en un router.
    fn lookup_route(&self, router: &DeviceV2, dst_ip: u32) -> Option<(bool, String)> {
        // 1. Rutas conectadas (interfaces up)
        let mut best_pref: i32 = -1;
        let mut best: Option<(bool, String)> = None;
        for iface in &router.interfaces {
            if !iface.up {
                continue;
            }
            if let Some(info) = ipv4_info(&iface.ip, iface.prefix) {
                if (dst_ip & info.mask) == info.network && (iface.prefix as i32) > best_pref {
                    best_pref = iface.prefix as i32;
                    best = Some((true, iface.name.clone()));
                }
            }
        }
        // 2. Rutas estáticas
        for rt in &router.static_routes {
            if let Some(info) = ipv4_info(&rt.dst, rt.prefix) {
                if (dst_ip & info.mask) == info.network && (rt.prefix as i32) > best_pref {
                    best_pref = rt.prefix as i32;
                    best = Some((false, rt.next_hop.clone()));
                }
            }
        }
        best
    }

    fn router_with_ip(&self, ip: &str) -> Option<(String, bool)> {
        for n in &self.nodes {
            if n.kind != "router" {
                continue;
            }
            for iface in &n.interfaces {
                if iface.ip == ip {
                    return Some((n.id.clone(), iface.up));
                }
            }
        }
        None
    }

    /// Enruta desde `start_router` hasta `dst_ip` devolviendo secuencia de routers o causa de descarte.
    fn route_ipv4(&self, start_router: &str, dst_ip_str: &str) -> Result<Vec<String>, (&'static str, String)> {
        let dst_ip = parse_ipv4(dst_ip_str).ok_or(("INVALID_IPV4", format!("IP destino inválida: {}", dst_ip_str)))?;
        let mut cur = start_router.to_string();
        let mut seen = BTreeSet::new();
        let mut path = vec![cur.clone()];
        for _ in 0..16 {
            if !seen.insert(cur.clone()) {
                return Err(("ROUTE_LOOP", "Bucle de enrutamiento detectado.".into()));
            }
            let r = self.find_node(&cur).ok_or(("NODE_NOT_FOUND", format!("Router inexistente: {}", cur)))?;
            let (connected, target) = self.lookup_route(r, dst_ip)
                .ok_or(("NO_ROUTE", format!("{} no tiene ruta hacia {}.", r.label, dst_ip_str)))?;
            if connected {
                return Ok(path);
            }
            let (next_r, up) = self.router_with_ip(&target)
                .ok_or(("NEXT_HOP_UNREACHABLE", format!("Siguiente salto {} inalcanzable desde {}.", target, r.label)))?;
            if !up {
                return Err(("NEXT_HOP_UNREACHABLE", format!("Interfaz {} del siguiente salto está caída (down).", target)));
            }
            // Confirmar enlace físico up entre cur y next_r
            let has_link = self.links.iter().any(|l| l.up && ((l.from == cur && l.to == next_r) || (l.from == next_r && l.to == cur)));
            if !has_link {
                return Err(("NEXT_HOP_UNREACHABLE", format!("Sin enlace activo entre {} y siguiente salto {}.", r.label, target)));
            }
            path.push(next_r.clone());
            cur = next_r;
        }
        Err(("TTL_EXPIRED", "TTL agotado al enrutar.".into()))
    }

    pub fn ping_ipv4(&mut self, src_id: &str, dst_id: &str, record_evidence: bool) -> (bool, String) {
        self.events.clear();
        self.last_src = src_id.into();
        self.last_dst = dst_id.into();
        let mut step = 1u32;

        let (Some(src), Some(dst)) = (self.find_node(src_id).cloned(), self.find_node(dst_id).cloned()) else {
            let msg: String = "Equipo de origen o destino no encontrado.".into();
            self.events.push(EvEvent { step, proto: "ERROR".into(), kind: "NODE_NOT_FOUND".into(), from: src_id.into(), to: dst_id.into(), link_id: String::new(), reason: msg.clone(), vlan: 0, ttl: 0 });
            self.last_status = "error".into();
            self.last_summary = msg.clone();
            return (false, msg);
        };

        if src.ip.is_empty() || dst.ip.is_empty() {
            let msg = format!("Ping fallido: {} o {} sin IPv4 configurada.", src.label, dst.label);
            self.events.push(EvEvent { step, proto: "ERROR".into(), kind: "MISSING_IP".into(), from: src.id.clone(), to: dst.id.clone(), link_id: String::new(), reason: msg.clone(), vlan: 0, ttl: 0 });
            self.last_status = "error".into();
            self.last_summary = msg.clone();
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "ping".into(), src_id: src.id, dst_id: dst.id, host: String::new(), ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("ping {}", dst.ip) });
            }
            return (false, msg);
        }

        let src_vlan = self.node_vlan(&src.id);
        let dst_vlan = self.node_vlan(&dst.id);
        let same_net = same_subnet(&src.ip, src.prefix, &dst.ip, dst.prefix);

        if same_net {
            // Caso L2: deben compartir VLAN y camino Ethernet
            if src_vlan != dst_vlan {
                let msg = format!("Aislamiento L2: {} está en VLAN {} y {} en VLAN {}.", src.label, src_vlan, dst.label, dst_vlan);
                self.events.push(EvEvent { step, proto: "ERROR".into(), kind: "VLAN_DROP".into(), from: src.id.clone(), to: dst.id.clone(), link_id: String::new(), reason: msg.clone(), vlan: src_vlan, ttl: 0 });
                self.last_status = "error".into();
                self.last_summary = msg.clone();
                if record_evidence {
                    self.evidence_log.push(EvidenceEntry { kind: "ping".into(), src_id: src.id, dst_id: dst.id, host: String::new(), ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("ping {}", dst.ip) });
                }
                return (false, msg);
            }
            let Some(hops) = self.find_l2_path(&src.id, &dst.id, src_vlan) else {
                let msg = format!("Sin ruta L2 activa en VLAN {} entre {} y {} (enlace caído o VLAN bloqueada en troncal).", src_vlan, src.label, dst.label);
                self.events.push(EvEvent { step, proto: "ERROR".into(), kind: "NO_PATH".into(), from: src.id.clone(), to: dst.id.clone(), link_id: String::new(), reason: msg.clone(), vlan: src_vlan, ttl: 0 });
                self.last_status = "error".into();
                self.last_summary = msg.clone();
                if record_evidence {
                    self.evidence_log.push(EvidenceEntry { kind: "ping".into(), src_id: src.id, dst_id: dst.id, host: String::new(), ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("ping {}", dst.ip) });
                }
                return (false, msg);
            };
            let first_lnk = hops.first().map(|h| h.1.clone()).unwrap_or_default();
            let last_lnk = hops.last().map(|h| h.1.clone()).unwrap_or_default();
            let has_cache = self.find_node(&src.id).map(|n| n.arp_cache.contains_key(&dst.ip)).unwrap_or(false);
            let mut has_arp = false;
            let mut cache_hit = false;

            if !has_cache {
                has_arp = true;
                self.events.push(EvEvent { step, proto: "ARP".into(), kind: "ARP_REQUEST".into(), from: src.id.clone(), to: "broadcast".into(), link_id: first_lnk.clone(), reason: format!("ARP Request: ¿quién tiene {}?", dst.ip), vlan: src_vlan, ttl: 0 });
                step += 1;
                if let Some(sw_hop) = hops.first() {
                    if let Some(l) = self.find_link(&sw_hop.1).cloned() {
                        let next_id = if l.from == sw_hop.0 { l.to.clone() } else { l.from.clone() };
                        if let Some(ni) = self.node_idx(&next_id) {
                            if self.nodes[ni].kind == "switch" {
                                let p_in = if l.from == next_id { l.from_port.clone() } else { l.to_port.clone() };
                                self.nodes[ni].mac_table.insert(src.mac.clone(), p_in);
                                self.events.push(EvEvent { step, proto: "SWITCH".into(), kind: "MAC_LEARN".into(), from: next_id.clone(), to: next_id.clone(), link_id: l.id.clone(), reason: format!("{} aprende MAC origen {} en VLAN {}.", self.nodes[ni].label, src.mac, src_vlan), vlan: src_vlan, ttl: 0 });
                                step += 1;
                            }
                        }
                    }
                }
                if let Some(si) = self.node_idx(&src.id) { self.nodes[si].arp_cache.insert(dst.ip.clone(), dst.mac.clone()); }
                if let Some(di) = self.node_idx(&dst.id) { self.nodes[di].arp_cache.insert(src.ip.clone(), src.mac.clone()); }
                if let Some(last_h) = hops.last() {
                    if let Some(l) = self.find_link(&last_h.1).cloned() {
                        let sw_id = last_h.0.clone();
                        if let Some(si) = self.node_idx(&sw_id) {
                            if self.nodes[si].kind == "switch" {
                                let p_dst = if l.from == sw_id { l.from_port.clone() } else { l.to_port.clone() };
                                self.nodes[si].mac_table.insert(dst.mac.clone(), p_dst);
                            }
                        }
                    }
                }
                self.events.push(EvEvent { step, proto: "ARP".into(), kind: "ARP_REPLY".into(), from: dst.id.clone(), to: src.id.clone(), link_id: last_lnk.clone(), reason: format!("ARP Reply: {} está en {}.", dst.ip, dst.mac), vlan: src_vlan, ttl: 0 });
                step += 1;
            } else {
                cache_hit = true;
                self.events.push(EvEvent { step, proto: "ARP".into(), kind: "ARP_CACHE_HIT".into(), from: src.id.clone(), to: dst.id.clone(), link_id: first_lnk.clone(), reason: format!("Caché ARP activa: {} ya conoce {}.", src.label, dst.mac), vlan: src_vlan, ttl: 0 });
                step += 1;
            }

            self.events.push(EvEvent { step, proto: "ICMP".into(), kind: "ICMP_ECHO_REQUEST".into(), from: src.id.clone(), to: dst.id.clone(), link_id: first_lnk.clone(), reason: format!("ICMP Echo Request {} → {}.", src.ip, dst.ip), vlan: src_vlan, ttl: 64 });
            step += 1;
            self.events.push(EvEvent { step, proto: "ICMP".into(), kind: "ICMP_ECHO_REPLY".into(), from: dst.id.clone(), to: src.id.clone(), link_id: last_lnk, reason: format!("ICMP Echo Reply {} → {}.", dst.ip, src.ip), vlan: src_vlan, ttl: 64 });
            let msg = format!("✓ Ping exitoso (Rust/WASM): {} → {} ({}).", src.label, dst.label, if cache_hit { "caché ARP" } else { "ARP + ICMP" });
            self.last_status = "done".into();
            self.last_summary = msg.clone();
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "ping".into(), src_id: src.id, dst_id: dst.id, host: String::new(), ok: true, has_arp, cache_hit, topology_rev: self.topology_rev, cmd: format!("ping {}", dst.ip) });
            }
            return (true, msg);
        }

        // Caso L3: enrutado entre subredes
        let Some((src_r, _)) = self.connected_router_for_host(&src.id) else {
            let msg = format!("{} no alcanza su puerta de enlace {}.", src.label, src.gateway);
            self.events.push(EvEvent { step, proto: "ERROR".into(), kind: "NO_GATEWAY".into(), from: src.id.clone(), to: dst.id.clone(), link_id: String::new(), reason: msg.clone(), vlan: src_vlan, ttl: 0 });
            self.last_status = "error".into();
            self.last_summary = msg.clone();
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "ping".into(), src_id: src.id, dst_id: dst.id, host: String::new(), ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("ping {}", dst.ip) });
            }
            return (false, msg);
        };
        if let Err((code, reason)) = self.route_ipv4(&src_r, &dst.ip) {
            self.events.push(EvEvent { step, proto: "ERROR".into(), kind: code.into(), from: src_r, to: dst.id.clone(), link_id: String::new(), reason: reason.clone(), vlan: 0, ttl: 0 });
            self.last_status = "error".into();
            self.last_summary = reason.clone();
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "ping".into(), src_id: src.id, dst_id: dst.id, host: String::new(), ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("ping {}", dst.ip) });
            }
            return (false, reason);
        }
        // Verificar retorno
        let Some((dst_r, _)) = self.connected_router_for_host(&dst.id) else {
            let msg = format!("Fallo de retorno (NO_RETURN): {} no alcanza su puerta de enlace {}.", dst.label, dst.gateway);
            self.events.push(EvEvent { step, proto: "ERROR".into(), kind: "NO_RETURN".into(), from: dst.id.clone(), to: src.id.clone(), link_id: String::new(), reason: msg.clone(), vlan: dst_vlan, ttl: 0 });
            self.last_status = "error".into();
            self.last_summary = msg.clone();
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "ping".into(), src_id: src.id, dst_id: dst.id, host: String::new(), ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("ping {}", dst.ip) });
            }
            return (false, msg);
        };
        if let Err((_code, reason)) = self.route_ipv4(&dst_r, &src.ip) {
            let msg = format!("Fallo de retorno (NO_RETURN): ida llegó a {}, pero retorno falló: {}", dst.label, reason);
            self.events.push(EvEvent { step, proto: "ERROR".into(), kind: "NO_RETURN".into(), from: dst_r, to: src.id.clone(), link_id: String::new(), reason: msg.clone(), vlan: 0, ttl: 0 });
            self.last_status = "error".into();
            self.last_summary = msg.clone();
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "ping".into(), src_id: src.id, dst_id: dst.id, host: String::new(), ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("ping {}", dst.ip) });
            }
            return (false, msg);
        }

        self.events.push(EvEvent { step, proto: "ICMP".into(), kind: "ICMP_ECHO_REQUEST".into(), from: src.id.clone(), to: dst.id.clone(), link_id: String::new(), reason: format!("ICMP Echo Request enrutado {} → {}.", src.ip, dst.ip), vlan: 0, ttl: 62 });
        step += 1;
        self.events.push(EvEvent { step, proto: "ICMP".into(), kind: "ICMP_ECHO_REPLY".into(), from: dst.id.clone(), to: src.id.clone(), link_id: String::new(), reason: format!("ICMP Echo Reply de retorno {} → {}.", dst.ip, src.ip), vlan: 0, ttl: 62 });
        let msg = format!("✓ Ping enrutado exitoso (Rust/WASM): {} ↔ {}.", src.label, dst.label);
        self.last_status = "done".into();
        self.last_summary = msg.clone();
        if record_evidence {
            self.evidence_log.push(EvidenceEntry { kind: "ping".into(), src_id: src.id, dst_id: dst.id, host: String::new(), ok: true, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("ping {}", dst.ip) });
        }
        (true, msg)
    }

    pub fn duplicate_ipv6(&self) -> Option<String> {
        let mut seen: Vec<(String, [u16; 8])> = Vec::new();
        for n in &self.nodes {
            if n.ipv6.trim().is_empty() {
                continue;
            }
            if let Some(exp) = expand_ipv6(&n.ipv6) {
                if seen.iter().any(|(_, e)| *e == exp) {
                    return Some(n.ipv6.clone());
                }
                seen.push((n.id.clone(), exp));
            }
        }
        None
    }

    pub fn ping_ipv6(&mut self, src_id: &str, dst_id: &str, record_evidence: bool) -> (bool, String) {
        self.events.clear();
        self.last_src = src_id.into();
        self.last_dst = dst_id.into();
        let mut step = 1u32;
        let (Some(src), Some(dst)) = (self.find_node(src_id).cloned(), self.find_node(dst_id).cloned()) else {
            return (false, "Equipo no encontrado.".into());
        };
        if expand_ipv6(&src.ipv6).is_none() || expand_ipv6(&dst.ipv6).is_none() {
            let msg: String = "Ping6 fallido: dirección IPv6 faltante o inválida.".into();
            self.events.push(EvEvent { step, proto: "ERROR".into(), kind: "INVALID_IPV6".into(), from: src.id.clone(), to: dst.id.clone(), link_id: String::new(), reason: msg.clone(), vlan: 0, ttl: 0 });
            self.last_status = "error".into();
            self.last_summary = msg.clone();
            return (false, msg);
        }
        if same_ipv6(&src.ipv6, &dst.ipv6) {
            let msg = format!("DAD duplicado: {} y {} comparten la misma dirección IPv6 (equivalente expandida/comprimida).", src.label, dst.label);
            self.events.push(EvEvent { step, proto: "ERROR".into(), kind: "DAD_DUPLICATE".into(), from: src.id.clone(), to: dst.id.clone(), link_id: String::new(), reason: msg.clone(), vlan: 0, ttl: 0 });
            self.last_status = "error".into();
            self.last_summary = msg.clone();
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "ping6".into(), src_id: src.id, dst_id: dst.id, host: String::new(), ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("ping6 {}", dst.ipv6) });
            }
            return (false, msg);
        }
        if !same_ipv6_prefix64(&src.ipv6, &dst.ipv6) {
            let msg: String = "Ping6 fallido: prefijos /64 distintos.".into();
            self.events.push(EvEvent { step, proto: "ERROR".into(), kind: "DIFF_PREFIX64".into(), from: src.id.clone(), to: dst.id.clone(), link_id: String::new(), reason: msg.clone(), vlan: 0, ttl: 0 });
            self.last_status = "error".into();
            self.last_summary = msg.clone();
            return (false, msg);
        }
        let vlan = self.node_vlan(&src.id);
        if self.find_l2_path(&src.id, &dst.id, vlan).is_none() {
            let msg: String = "Ping6 fallido: sin conectividad Ethernet L2.".into();
            self.events.push(EvEvent { step, proto: "ERROR".into(), kind: "NO_PATH".into(), from: src.id.clone(), to: dst.id.clone(), link_id: String::new(), reason: msg.clone(), vlan, ttl: 0 });
            self.last_status = "error".into();
            self.last_summary = msg.clone();
            return (false, msg);
        }
        self.events.push(EvEvent { step, proto: "NDP".into(), kind: "NS".into(), from: src.id.clone(), to: "multicast".into(), link_id: String::new(), reason: format!("Neighbor Solicitation para {}.", dst.ipv6), vlan, ttl: 255 });
        step += 1;
        self.events.push(EvEvent { step, proto: "NDP".into(), kind: "NA".into(), from: dst.id.clone(), to: src.id.clone(), link_id: String::new(), reason: format!("Neighbor Advertisement: {} → {}.", dst.ipv6, dst.mac), vlan, ttl: 255 });
        step += 1;
        self.events.push(EvEvent { step, proto: "ICMPv6".into(), kind: "ICMPV6_ECHO_REQUEST".into(), from: src.id.clone(), to: dst.id.clone(), link_id: String::new(), reason: format!("ICMPv6 Echo Request {} → {}.", src.ipv6, dst.ipv6), vlan, ttl: 64 });
        step += 1;
        self.events.push(EvEvent { step, proto: "ICMPv6".into(), kind: "ICMPV6_ECHO_REPLY".into(), from: dst.id.clone(), to: src.id.clone(), link_id: String::new(), reason: format!("ICMPv6 Echo Reply {} → {}.", dst.ipv6, src.ipv6), vlan, ttl: 64 });
        let msg = format!("✓ Ping6 exitoso (Rust/WASM): {} ↔ {}.", src.label, dst.label);
        self.last_status = "done".into();
        self.last_summary = msg.clone();
        if record_evidence {
            self.evidence_log.push(EvidenceEntry { kind: "ping6".into(), src_id: src.id, dst_id: dst.id, host: String::new(), ok: true, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("ping6 {}", dst.ipv6) });
        }
        (true, msg)
    }

    pub fn dhcp_renew(&mut self, client_id: &str, record_evidence: bool) -> Result<String, String> {
        let Some(ci) = self.node_idx(client_id) else {
            return Err("Cliente no encontrado.".into());
        };
        let cvlan = self.node_vlan(client_id);
        let srv_idx = self.nodes.iter().position(|n| {
            n.dhcp.as_ref().map(|d| d.enabled).unwrap_or(false)
                && self.find_l2_path(client_id, &n.id, cvlan).is_some()
        });
        let Some(si) = srv_idx else {
            let msg = "No se encontró servidor DHCP activo en esta VLAN.".to_string();
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "dhcp".into(), src_id: client_id.into(), dst_id: String::new(), host: String::new(), ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: "dhcp renew".into() });
            }
            return Err(msg);
        };
        let dhcp = self.nodes[si].dhcp.clone().unwrap();
        let start = parse_ipv4(&dhcp.pool_start).ok_or("Pool DHCP inicio inválido.")?;
        let end = parse_ipv4(&dhcp.pool_end).ok_or("Pool DHCP fin inválido.")?;
        let used: BTreeSet<String> = dhcp.leases.values().cloned().collect();
        let mut chosen = dhcp.leases.get(client_id).cloned();
        if chosen.is_none() {
            for cand in start..=end {
                let s = format_ipv4(cand);
                if !used.contains(&s) {
                    chosen = Some(s);
                    break;
                }
            }
        }
        let Some(ip) = chosen else {
            return Err("Rango DHCP agotado.".into());
        };
        if let Some(d) = self.nodes[si].dhcp.as_mut() {
            d.leases.insert(client_id.into(), ip.clone());
        }
        self.nodes[ci].ip = ip.clone();
        self.nodes[ci].prefix = dhcp.prefix;
        self.nodes[ci].gateway = dhcp.gateway;
        self.nodes[ci].dns = dhcp.dns;
        self.nodes[ci].ip_source = "dhcp".into();
        if record_evidence {
            self.evidence_log.push(EvidenceEntry { kind: "dhcp".into(), src_id: client_id.into(), dst_id: self.nodes[si].id.clone(), host: String::new(), ok: true, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: "dhcp renew".into() });
        }
        Ok(ip)
    }

    pub fn resolve_dns(&mut self, client_id: &str, host: &str, record_evidence: bool) -> Result<String, (&'static str, String)> {
        let h = host.trim().to_ascii_lowercase();
        let Some(client) = self.find_node(client_id).cloned() else {
            return Err(("NODE_NOT_FOUND", "Cliente no encontrado.".into()));
        };
        if client.dns.is_empty() {
            return Err(("NO_DNS", "El cliente no tiene servidor DNS configurado.".into()));
        }
        let srv_opt = self.nodes.iter().find(|n| n.ip == client.dns && n.dns_cfg.as_ref().map(|d| d.enabled).unwrap_or(false)).cloned();
        let Some(srv) = srv_opt else {
            let msg = format!("Servidor DNS {} inalcanzable o deshabilitado.", client.dns);
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "dns".into(), src_id: client_id.into(), dst_id: String::new(), host: h, ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("nslookup {}", host) });
            }
            return Err(("DNS_UNREACHABLE", msg));
        };
        let cvlan = self.node_vlan(client_id);
        if self.find_l2_path(client_id, &srv.id, cvlan).is_none() {
            let msg = format!("Sin conectividad de red hacia el servidor DNS {}.", srv.ip);
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "dns".into(), src_id: client_id.into(), dst_id: srv.id, host: h, ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("nslookup {}", host) });
            }
            return Err(("DNS_BLOCKED", msg));
        }
        let rec = srv.dns_cfg.and_then(|d| d.records.get(&h).cloned());
        if let Some(ip) = rec {
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "dns".into(), src_id: client_id.into(), dst_id: srv.id, host: h, ok: true, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("nslookup {}", host) });
            }
            Ok(ip)
        } else {
            let msg = format!("NXDOMAIN: {} no existe en el servidor DNS {}.", host, srv.ip);
            if record_evidence {
                self.evidence_log.push(EvidenceEntry { kind: "dns".into(), src_id: client_id.into(), dst_id: srv.id, host: h, ok: false, has_arp: false, cache_hit: false, topology_rev: self.topology_rev, cmd: format!("nslookup {}", host) });
            }
            Err(("NXDOMAIN", msg))
        }
    }

    fn has_evidence<F>(&self, pred: F) -> (bool, bool, String)
    where
        F: Fn(&EvidenceEntry) -> bool,
    {
        for e in &self.evidence_log {
            if e.topology_rev == self.topology_rev && pred(e) {
                return (true, false, e.cmd.clone());
            }
        }
        for e in &self.evidence_log {
            if e.topology_rev != self.topology_rev && pred(e) {
                return (false, true, format!("rev #{}", e.topology_rev));
            }
        }
        (false, false, String::new())
    }

    fn check_ev<F>(&self, id: &str, group: &'static str, max: u32, label: &str, pred: F, hint: &str, target: &str, blocked_by: &str) -> EvalCheck
    where
        F: Fn(&EvidenceEntry) -> bool,
    {
        if !blocked_by.is_empty() {
            return chk_blk(id, "evidence", group, max, label, &format!("Bloqueado: {}", blocked_by), target, blocked_by, hint);
        }
        let (ok, stale, meta) = self.has_evidence(pred);
        if ok {
            chk_ok(id, "evidence", group, max, label, &format!("✓ Verificada en rev #{}: {}.", self.topology_rev, meta), target)
        } else if stale {
            chk_pend(id, "evidence", group, max, label, &format!("⚠ Obsoleta ({} ≠ actual #{}): vuelve a ejecutar la prueba.", meta, self.topology_rev), target, hint)
        } else {
            chk_pend(id, "evidence", group, max, label, hint, target, hint)
        }
    }

    /// Evaluación 100 % no destructiva: clona el estado interno antes de ejecutar sondas.
    pub fn evaluate_json(&self, interp_a: &str, interp_b: &str) -> String {
        let mut probe = self.clone();
        let mut checks: Vec<EvalCheck> = Vec::new();
        let pair = |e: &EvidenceEntry, kind: &str, a: &str, b: &str, ok: bool| {
            e.kind == kind && e.ok == ok && ((e.src_id == a && e.dst_id == b) || (e.src_id == b && e.dst_id == a))
        };
        let dir = |e: &EvidenceEntry, kind: &str, s: &str, d: &str, ok: bool| {
            e.kind == kind && e.ok == ok && e.src_id == s && e.dst_id == d
        };

        let (corr_a, corr_b) = match self.module_id.as_str() {
            "redes-m01" => ("a", "b"),
            "redes-m02" => ("a", "b"),
            "redes-m03" => ("a", "b"),
            "redes-m04" => ("b", "a"),
            "redes-m05" => ("a", "a"),
            "redes-m06" => ("a", "b"),
            "redes-m07" => ("a", "b"),
            "redes-m08" => ("a", "b"),
            _ => ("", ""),
        };

        match self.module_id.as_str() {
            "redes-m01" => {
                let pc1 = self.find_node("pc-1");
                let pc2 = self.find_node("pc-2");
                let pc3 = self.find_node("pc-3");
                let c2 = self.links.iter().any(|l| l.up && (l.from == "pc-2" || l.to == "pc-2"));
                let c3 = self.links.iter().any(|l| l.up && (l.from == "pc-3" || l.to == "pc-3"));
                let pc2_ok = pc2.map(|p| !p.ip.is_empty() && p.prefix == 24 && same_subnet(&p.ip, p.prefix, "192.168.10.1", 24)).unwrap_or(false);
                let all_net = [pc1, pc2, pc3].iter().all(|o| o.map(|p| !p.ip.is_empty() && p.prefix == 24 && same_subnet(&p.ip, p.prefix, "192.168.10.1", 24)).unwrap_or(false));
                let uniq = {
                    let mut s = BTreeSet::new();
                    for o in [pc1, pc2, pc3].into_iter().flatten() { if !o.ip.is_empty() { s.insert(o.ip.clone()); } }
                    s.len() == 3
                };
                let (p12, r12) = probe.ping_ipv4("pc-1", "pc-2", false);
                let (p13, r13) = probe.ping_ipv4("pc-1", "pc-3", false);

                checks.push(if !c2 {
                    chk_blk("m01-f-12", "functioning", "Conectividad", 20, "PC-1 comunica con PC-2 por ICMP", "Enlace de PC-2 caído: bloquea la prueba de conectividad.", "pc-2", "Falta conectar PC-2.", "Conecta PC-2 al switch.")
                } else if p12 {
                    chk_ok("m01-f-12", "functioning", "Conectividad", 20, "PC-1 comunica con PC-2 por ICMP", "Echo Reply recibido.", "pc-2")
                } else {
                    chk_pend("m01-f-12", "functioning", "Conectividad", 20, "PC-1 comunica con PC-2 por ICMP", if !pc2_ok { "Revisa la dirección o el prefijo de PC-2." } else { &r12 }, "pc-2", "Asigna a PC-2 una IP única en 192.168.10.0/24.")
                });

                checks.push(if !c3 {
                    chk_blk("m01-f-13", "functioning", "Conectividad", 20, "PC-1 comunica con PC-3 por ICMP", "Falta conectar PC-3: el enlace ausente bloquea la prueba de conectividad.", "pc-3", "Falta conectar PC-3.", "Conecta cualquier puerto libre de PC-3 hacia Switch-0.")
                } else if p13 {
                    chk_ok("m01-f-13", "functioning", "Conectividad", 20, "PC-1 comunica con PC-3 por ICMP", "Echo Reply recibido.", "pc-3")
                } else {
                    chk_pend("m01-f-13", "functioning", "Conectividad", 20, "PC-1 comunica con PC-3 por ICMP", &r13, "pc-3", "Asigna a PC-3 una IP única en 192.168.10.0/24.")
                });

                checks.push(if all_net && uniq {
                    chk_ok("m01-c-ip", "constraints", "Direccionamiento", 15, "Los 3 PCs están en 192.168.10.0/24 con IP única", "Subred /24 y direcciones únicas correctas.", "pc-2")
                } else if !pc2_ok {
                    chk_pend("m01-c-ip", "constraints", "Direccionamiento", 15, "Los 3 PCs están en 192.168.10.0/24 con IP única", "Revisa la dirección o el prefijo de PC-2.", "pc-2", "Usa 192.168.10.20/24 u otra IP libre en /24.")
                } else {
                    chk_pend("m01-c-ip", "constraints", "Direccionamiento", 15, "Los 3 PCs están en 192.168.10.0/24 con IP única", "Revisa que PC-3 tenga IP única en 192.168.10.0/24.", "pc-3", "Configura una IP libre /24 en PC-3.")
                });

                let missing_pcs: Vec<&str> = ["pc-1", "pc-2", "pc-3"]
                    .into_iter()
                    .filter(|id| !self.links.iter().any(|l| l.up && (l.from == *id || l.to == *id)))
                    .collect();
                let all_conn = missing_pcs.is_empty();
                let cab_msg = if all_conn {
                    "Enlaces activos en PC-1, PC-2 y PC-3.".to_string()
                } else {
                    format!("Falta conectar {}.", missing_pcs.join(", ").replace("pc-", "PC-"))
                };
                let cab_target = missing_pcs.first().copied().unwrap_or("sw-0");
                checks.push(if all_conn {
                    chk_ok("m01-c-cab", "constraints", "Cableado", 15, "Los 3 PCs están cableados al switch (cualquier puerto válido)", &cab_msg, "sw-0")
                } else {
                    chk_pend("m01-c-cab", "constraints", "Cableado", 15, "Los 3 PCs están cableados al switch (cualquier puerto válido)", &cab_msg, cab_target, "Conecta el equipo faltante a cualquier puerto libre del switch.")
                });

                checks.push(self.check_ev("m01-e-12", "Evidencias", 10, "Evidencia práctica: ping exitoso PC-1 ↔ PC-2", |e| pair(e, "ping", "pc-1", "pc-2", true), "Falta ejecutar la prueba de conectividad entre PC-1 y PC-2.", "pc-1", if !p12 { "Corrige PC-2 antes de evidenciar el ping." } else { "" }));
                checks.push(self.check_ev("m01-e-13", "Evidencias", 10, "Evidencia práctica: ping exitoso PC-1 ↔ PC-3", |e| pair(e, "ping", "pc-1", "pc-3", true), "Falta ejecutar la prueba de conectividad entre PC-1 y PC-3.", "pc-3", if !c3 { "Falta conectar PC-3." } else if !p13 { "Corrige IPv4 de PC-3 antes de evidenciar." } else { "" }));
            }
            "redes-m02" => {
                let c2 = self.links.iter().any(|l| l.up && (l.from == "pc-2" || l.to == "pc-2"));
                let mut s_probe = self.clone();
                for n in &mut s_probe.nodes { n.arp_cache.clear(); n.mac_table.clear(); }
                let (p1, r1) = s_probe.ping_ipv4("pc-1", "pc-2", false);
                let first_arp = s_probe.events.iter().any(|e| e.kind == "ARP_REQUEST");
                let (p2, _) = s_probe.ping_ipv4("pc-1", "pc-2", false);
                let second_arp = s_probe.events.iter().any(|e| e.kind == "ARP_REQUEST");
                let mac_cnt = s_probe.find_node("sw-0").map(|n| n.mac_table.len()).unwrap_or(0);
                let same = same_subnet(&self.find_node("pc-1").map(|n| n.ip.clone()).unwrap_or_default(), 24, &self.find_node("pc-2").map(|n| n.ip.clone()).unwrap_or_default(), 24);

                checks.push(if !c2 {
                    chk_blk("m02-f-lan", "functioning", "Reparación", 25, "LAN reparada: PC-1 → Switch-0 → PC-2 responde ping", "Enlace de PC-2 desconectado.", "pc-2", "Falta conectar PC-2 a Switch-0.", "Conecta PC-2 al switch para restaurar el tráfico.")
                } else if p1 {
                    chk_ok("m02-f-lan", "functioning", "Reparación", 25, "LAN reparada: PC-1 → Switch-0 → PC-2 responde ping", "Conectividad restaurada.", "sw-0")
                } else {
                    chk_pend("m02-f-lan", "functioning", "Reparación", 25, "LAN reparada: PC-1 → Switch-0 → PC-2 responde ping", &r1, "pc-2", "Revisa cableado e IPv4.")
                });
                checks.push(if p1 && p2 && first_arp && !second_arp {
                    chk_ok("m02-f-arp", "functioning", "ARP y caché", 15, "Switch aprende MACs y el 2.º ping omite ARP", "1.º ping usó ARP; 2.º reutilizó caché.", "sw-0")
                } else {
                    chk_pend("m02-f-arp", "functioning", "ARP y caché", 15, "Switch aprende MACs y el 2.º ping omite ARP", "Asegura conectividad para poblar caché ARP y tabla MAC.", "sw-0", "Repara el enlace y repite el ping.")
                });
                checks.push(if mac_cnt >= 2 {
                    chk_ok("m02-c-mac", "constraints", "Tabla MAC", 15, "Tabla MAC del switch con origen aprendido", "El switch aprendió al menos 2 MACs.", "sw-0")
                } else {
                    chk_pend("m02-c-mac", "constraints", "Tabla MAC", 15, "Tabla MAC del switch con origen aprendido", "Falta tráfico bidireccional por Switch-0.", "sw-0", "Conecta PC-2 y genera tráfico.")
                });
                checks.push(if same {
                    chk_ok("m02-c-sub", "constraints", "Subred", 15, "Ambos equipos permanecen en la misma subred LAN", "Dominio de broadcast válido.", "pc-1")
                } else {
                    chk_pend("m02-c-sub", "constraints", "Subred", 15, "Ambos equipos permanecen en la misma subred LAN", "Ambos PCs deben estar en la misma subred.", "pc-2", "Ajusta IP/prefijo para compartir subred.")
                });
                let blk = if !c2 { "Repara primero el enlace de PC-2." } else { "" };
                checks.push(self.check_ev("m02-e-arp", "Evidencias", 10, "Evidencia práctica: 1.º ping con caché vacía (ARP)", |e| pair(e, "ping", "pc-1", "pc-2", true) && e.has_arp, "Ejecuta ping PC-1 ↔ PC-2 con la caché vacía.", "pc-1", blk));
                checks.push(self.check_ev("m02-e-hit", "Evidencias", 10, "Evidencia práctica: 2.º ping con caché ARP activa", |e| pair(e, "ping", "pc-1", "pc-2", true) && e.cache_hit && !e.has_arp, "Vuelve a ejecutar ping sin reiniciar cachés.", "pc-1", blk));
            }
            "redes-m03" => {
                let a1 = self.find_node("pc-a1"); let a2 = self.find_node("pc-a2");
                let b1 = self.find_node("pc-b1"); let b2 = self.find_node("pc-b2");
                let ia = a1.and_then(|n| ipv4_info(&n.ip, n.prefix));
                let ib = b1.and_then(|n| ipv4_info(&n.ip, n.prefix));
                let (pa, ra) = probe.ping_ipv4("pc-a1", "pc-a2", false);
                let (pb, rb) = probe.ping_ipv4("pc-b1", "pc-b2", false);
                let inside = match (&ia, &ib) {
                    (Some(x), Some(y)) => {
                        subnet_inside(&format_ipv4(x.network), x.prefix, "10.20.0.0", 24)
                            && subnet_inside(&format_ipv4(y.network), y.prefix, "10.20.0.0", 24)
                            && [a1, a2, b1, b2].iter().all(|o| {
                                o.and_then(|p| ipv4_info(&p.ip, p.prefix))
                                    .map(|inf| subnet_inside(&format_ipv4(inf.network), inf.prefix, "10.20.0.0", 24))
                                    .unwrap_or(false)
                            })
                    }
                    _ => false,
                };
                let disjoint = match (&ia, &ib) {
                    (Some(x), Some(y)) => !subnets_overlap(&format_ipv4(x.network), x.prefix, &format_ipv4(y.network), y.prefix),
                    _ => false,
                };
                let cap_ok = ia.as_ref().map(|x| x.usable_hosts >= 50).unwrap_or(false) && ib.as_ref().map(|y| y.usable_hosts >= 25).unwrap_or(false);
                let valid_hosts = [a1, a2, b1, b2].iter().all(|o| {
                    o.and_then(|p| ipv4_info(&p.ip, p.prefix).map(|inf| inf.ip != inf.network && inf.ip != inf.broadcast)).unwrap_or(false)
                });
                let pair_ok = a1.zip(a2).map(|(x, y)| x.ip != y.ip && same_subnet(&x.ip, x.prefix, &y.ip, y.prefix)).unwrap_or(false)
                    && b1.zip(b2).map(|(x, y)| x.ip != y.ip && same_subnet(&x.ip, x.prefix, &y.ip, y.prefix)).unwrap_or(false);

                checks.push(if pa { chk_ok("m03-f-a", "functioning", "Conectividad", 20, "Laboratorio A comunica internamente", "Ping A1 ↔ A2 OK.", "pc-a1") } else { chk_pend("m03-f-a", "functioning", "Conectividad", 20, "Laboratorio A comunica internamente", &ra, "pc-a1", "Revisa prefijo e IP de PC-A1/A2.") });
                checks.push(if pb { chk_ok("m03-f-b", "functioning", "Conectividad", 20, "Laboratorio B comunica internamente", "Ping B1 ↔ B2 OK.", "pc-b1") } else { chk_pend("m03-f-b", "functioning", "Conectividad", 20, "Laboratorio B comunica internamente", &rb, "pc-b1", "Revisa prefijo e IP de PC-B1/B2.") });

                let disj_msg = if !inside { "Bloque fuera del rango 10.20.0.0/24." } else if !disjoint { "Solapamiento de subredes: aunque algún ping responda, Lab A y Lab B se solapan." } else { "Subredes dentro de 10.20.0.0/24 y disjuntas." };
                checks.push(if inside && disjoint { chk_ok("m03-c-disj", "constraints", "Subredes", 15, "Ambas subredes están dentro de 10.20.0.0/24 y son disjuntas", disj_msg, "sw-a") } else { chk_pend("m03-c-disj", "constraints", "Subredes", 15, "Ambas subredes están dentro de 10.20.0.0/24 y son disjuntas", disj_msg, "sw-a", "Usa dos subredes sin solape, p. ej. 10.20.0.0/26 y 10.20.0.64/27.") });

                let cap_msg = if !cap_ok { "Capacidad insuficiente: se requiere A≥50 hosts (/26) y B≥25 hosts (/27)." } else if !valid_hosts || !pair_ok { "Asignación inválida (duplicado, red o broadcast)." } else { "Capacidad y hosts utilizables correctos." };
                checks.push(if cap_ok && valid_hosts && pair_ok { chk_ok("m03-c-cap", "constraints", "Capacidad", 15, "Capacidad suficiente (A≥50, B≥25 hosts) y direcciones válidas", cap_msg, "pc-b1") } else { chk_pend("m03-c-cap", "constraints", "Capacidad", 15, "Capacidad suficiente (A≥50, B≥25 hosts) y direcciones válidas", cap_msg, "pc-b1", "Evita direcciones de red/broadcast y duplicados.") });

                checks.push(self.check_ev("m03-e-a", "Evidencias", 10, "Evidencia práctica: ping verificado en Lab A", |e| pair(e, "ping", "pc-a1", "pc-a2", true), "Ejecuta ping entre PC-A1 y PC-A2.", "pc-a1", ""));
                checks.push(self.check_ev("m03-e-b", "Evidencias", 10, "Evidencia práctica: ping verificado en Lab B", |e| pair(e, "ping", "pc-b1", "pc-b2", true), "Ejecuta ping entre PC-B1 y PC-B2.", "pc-b1", ""));
            }
            "redes-m04" => {
                let (fwd, rfwd) = probe.ping_ipv4("pc-norte", "pc-sur", false);
                let (rev, rrev) = probe.ping_ipv4("pc-sur", "pc-norte", false);
                let r1 = self.find_node("r-norte");
                let r2 = self.find_node("r-sur");
                let if_up = r1.map(|r| r.interfaces.iter().all(|i| i.up)).unwrap_or(false) && r2.map(|r| r.interfaces.iter().all(|i| i.up)).unwrap_or(false);
                let rts_ok = if_up
                    && self.route_ipv4("r-norte", "192.168.2.10").is_ok()
                    && self.route_ipv4("r-sur", "192.168.1.10").is_ok();
                let rts_msg = if rts_ok {
                    "Ambos routers enrutan la sede remota (ida y retorno).".to_string()
                } else if self.route_ipv4("r-norte", "192.168.2.10").is_ok() {
                    "Falta la ruta de retorno en R-Sur hacia 192.168.1.0/24.".to_string()
                } else if self.route_ipv4("r-sur", "192.168.1.10").is_ok() {
                    "Falta la ruta de ida en R-Norte hacia 192.168.2.0/24.".to_string()
                } else {
                    "Falta ruta estática de ida o de retorno.".to_string()
                };

                checks.push(if !if_up {
                    chk_blk("m04-f-fwd", "functioning", "Conectividad", 20, "Ping bidireccional Norte → Sur", "Interfaz caída en router impide el enrutamiento.", "r-sur", "Activa las interfaces de R-Sur (Gi0/1).", "Enciende Gi0/1 en R-Sur.")
                } else if fwd {
                    chk_ok("m04-f-fwd", "functioning", "Conectividad", 20, "Ping bidireccional Norte → Sur", "Ida y retorno operativos.", "r-norte")
                } else {
                    chk_pend("m04-f-fwd", "functioning", "Conectividad", 20, "Ping bidireccional Norte → Sur", &rfwd, "r-norte", "Añade ruta en R-Norte y retorno en R-Sur.")
                });
                checks.push(if !if_up {
                    chk_blk("m04-f-rev", "functioning", "Conectividad", 20, "Ping bidireccional Sur → Norte", "Interfaz caída en router impide el retorno.", "r-sur", "Activa las interfaces de R-Sur (Gi0/1).", "Enciende Gi0/1 en R-Sur.")
                } else if rev {
                    chk_ok("m04-f-rev", "functioning", "Conectividad", 20, "Ping bidireccional Sur → Norte", "Retorno confirmado.", "r-sur")
                } else {
                    chk_pend("m04-f-rev", "functioning", "Conectividad", 20, "Ping bidireccional Sur → Norte", &rrev, "r-sur", "Añade ruta estática de retorno hacia 192.168.1.0/24 vía 10.0.0.1.")
                });
                checks.push(if if_up { chk_ok("m04-c-if", "constraints", "Interfaces", 15, "Interfaces activas (up) en ambos routers", "Todas las interfaces en estado up.", "r-sur") } else { chk_pend("m04-c-if", "constraints", "Interfaces", 15, "Interfaces activas (up) en ambos routers", "Hay interfaces en estado down (revisa Gi0/1 de R-Sur).", "r-sur", "Activa Gi0/1.") });
                checks.push(if rts_ok { chk_ok("m04-c-rt", "constraints", "Rutas", 15, "Rutas estáticas presentes en ambos sentidos", &rts_msg, "r-norte") } else { chk_pend("m04-c-rt", "constraints", "Rutas", 15, "Rutas estáticas presentes en ambos sentidos", &rts_msg, "r-sur", "Configura rutas estáticas en R-Norte y R-Sur.") });
                checks.push(self.check_ev("m04-e-fwd", "Evidencias", 10, "Evidencia práctica: ping Norte → Sur verificado", |e| dir(e, "ping", "pc-norte", "pc-sur", true), "Ejecuta ping desde PC-Norte hacia PC-Sur.", "pc-norte", ""));
                checks.push(self.check_ev("m04-e-rev", "Evidencias", 10, "Evidencia práctica: ping Sur → Norte verificado", |e| dir(e, "ping", "pc-sur", "pc-norte", true), "Ejecuta ping desde PC-Sur hacia PC-Norte.", "pc-sur", ""));
            }
            "redes-m05" => {
                let (v10, r10) = probe.ping_ipv4("pc-v10-a", "pc-v10-b", false);
                let (v20, r20) = probe.ping_ipv4("pc-v20-a", "pc-v20-b", false);
                let (cross, _) = probe.ping_ipv4("pc-v10-a", "pc-v20-b", false);
                let trunk = self.find_link("lnk-trunk");
                let trunk_ok = trunk.map(|l| l.up && l.mode == "trunk" && l.allowed_vlans.contains(&10) && l.allowed_vlans.contains(&20)).unwrap_or(false);
                let missing_v20 = trunk.map(|l| l.mode == "trunk" && l.allowed_vlans.contains(&10) && !l.allowed_vlans.contains(&20)).unwrap_or(false);
                let all_connected = ["pc-v10-a", "pc-v10-b", "pc-v20-a", "pc-v20-b"].iter().all(|id| self.links.iter().any(|l| l.up && (l.from == *id || l.to == *id)));
                let acc_ok = self.node_vlan("pc-v10-a") == 10 && self.node_vlan("pc-v10-b") == 10 && self.node_vlan("pc-v20-a") == 20 && self.node_vlan("pc-v20-b") == 20;

                checks.push(if v10 { chk_ok("m05-f-v10", "functioning", "Acceso", 20, "VLAN 10 comunica entre ambos switches", "Tráfico VLAN 10 cruza el troncal.", "pc-v10-b") } else { chk_pend("m05-f-v10", "functioning", "Acceso", 20, "VLAN 10 comunica entre ambos switches", &r10, "pc-v10-b", "Revisa puerto de acceso de PC-V10-B (debe ser VLAN 10).") });
                checks.push(if v20 { chk_ok("m05-f-v20", "functioning", "Troncal", 20, "VLAN 20 comunica entre ambos switches", "Tráfico VLAN 20 cruza el troncal.", "lnk-trunk") } else { chk_pend("m05-f-v20", "functioning", "Troncal", 20, "VLAN 20 comunica entre ambos switches", if missing_v20 { "Falta permitir VLAN 20 en el troncal lnk-trunk." } else { &r20 }, "lnk-trunk", "Permite VLAN 10 y 20 en lnk-trunk.") });
                checks.push(if !all_connected {
                    chk_blk("m05-c-iso", "constraints", "Acceso", 15, "Aislamiento efectivo entre VLAN 10 y VLAN 20", "Un equipo desconectado no acredita aislamiento.", "sw-2", "Reconecta todos los equipos antes de validar aislamiento.", "Asegura los 4 PCs conectados.")
                } else if !cross && acc_ok {
                    chk_ok("m05-c-iso", "constraints", "Acceso", 15, "Aislamiento efectivo entre VLAN 10 y VLAN 20", "No hay cruce de capa 2 entre departamentos.", "sw-1")
                } else {
                    chk_pend("m05-c-iso", "constraints", "Acceso", 15, "Aislamiento efectivo entre VLAN 10 y VLAN 20", "Verifica que cada puerto de acceso tenga su VLAN correcta (10 o 20).", "sw-2", "Asigna VLAN 10 a PC-V10-A/B y VLAN 20 a PC-V20-A/B.")
                });
                checks.push(if trunk_ok { chk_ok("m05-c-trk", "constraints", "Troncal", 15, "Enlace troncal permite VLAN 10 y 20", "Troncal 802.1Q correcto.", "lnk-trunk") } else { chk_pend("m05-c-trk", "constraints", "Troncal", 15, "Enlace troncal permite VLAN 10 y 20", if missing_v20 { "Falta VLAN 20 en el troncal lnk-trunk." } else { "Habilita modo trunk y permite VLAN 10 y 20." }, "lnk-trunk", "Configura allowed=10,20 en lnk-trunk.") });
                checks.push(self.check_ev("m05-e-v10", "Evidencias", 7, "Evidencia práctica: ping exitoso VLAN 10", |e| pair(e, "ping", "pc-v10-a", "pc-v10-b", true), "Ejecuta ping entre PC-V10-A y PC-V10-B.", "pc-v10-a", ""));
                checks.push(self.check_ev("m05-e-v20", "Evidencias", 7, "Evidencia práctica: ping exitoso VLAN 20", |e| pair(e, "ping", "pc-v20-a", "pc-v20-b", true), "Ejecuta ping entre PC-V20-A y PC-V20-B.", "pc-v20-a", ""));
                checks.push(self.check_ev("m05-e-iso", "Evidencias", 6, "Evidencia práctica: aislamiento VLAN comprobado", |e| pair(e, "ping", "pc-v10-a", "pc-v20-b", false) || pair(e, "ping", "pc-v10-a", "pc-v20-a", false), "Prueba ping entre VLAN 10 y VLAN 20 y confirma que falla.", "pc-v10-a", if !all_connected { "Reconecta primero todos los equipos." } else { "" }));
            }
            "redes-m06" => {
                let c1 = self.find_node("pc-c1"); let c2 = self.find_node("pc-c2");
                let (p1, _) = probe.ping_ipv4("pc-c1", "srv-1", false);
                let (p2, _) = probe.ping_ipv4("pc-c2", "srv-1", false);
                let dns_res = probe.resolve_dns("pc-c1", "portal.sala.example", false);
                let dhcp_ok = c1.zip(c2).map(|(x, y)| x.ip_source == "dhcp" && y.ip_source == "dhcp" && !x.ip.is_empty() && !y.ip.is_empty() && x.ip != y.ip).unwrap_or(false);
                let params_ok = c1.zip(c2).map(|(x, y)| x.gateway == "192.168.30.1" && x.dns == "192.168.30.10" && y.gateway == "192.168.30.1" && y.dns == "192.168.30.10").unwrap_or(false);

                checks.push(if p1 && p2 { chk_ok("m06-f-ip", "functioning", "Conectividad", 20, "Ambos clientes alcanzan el servidor por IP", "Alcance L2/L3 OK.", "srv-1") } else { chk_pend("m06-f-ip", "functioning", "Conectividad", 20, "Ambos clientes alcanzan el servidor por IP", "El cliente aún no obtiene una concesión o no alcanza SRV-1.", "pc-c1", "Habilita DHCP en SRV-1 y solicita concesión en ambos PCs.") });
                let (dns_ok, dns_msg) = match &dns_res {
                    Ok(ip) if ip == "192.168.30.10" => (true, format!("Resuelto a {}.", ip)),
                    Ok(ip) => (false, format!("El nombre apunta a una dirección incorrecta ({}).", ip)),
                    Err(_) => (false, if p1 && p2 { "La IP responde pero el nombre no se resuelve." } else { "Configura el registro A portal.sala.example → 192.168.30.10." }.into()),
                };
                checks.push(if dns_ok { chk_ok("m06-f-dns", "functioning", "DNS", 20, "Resolución DNS de portal.sala.example exitosa", &dns_msg, "srv-1") } else if !(p1 && p2) { chk_blk("m06-f-dns", "functioning", "DNS", 20, "Resolución DNS de portal.sala.example exitosa", &dns_msg, "srv-1", "Primero obtén conectividad IP hacia SRV-1.", "Activa DHCP y renueva clientes.") } else { chk_pend("m06-f-dns", "functioning", "DNS", 20, "Resolución DNS de portal.sala.example exitosa", &dns_msg, "srv-1", "Añade registro A portal.sala.example = 192.168.30.10 en SRV-1.") });
                checks.push(if dhcp_ok { chk_ok("m06-c-dhcp", "constraints", "DHCP", 15, "IPs distintas obtenidas por DHCP (no manuales)", "Concesiones DHCP activas y distintas.", "pc-c1") } else { chk_pend("m06-c-dhcp", "constraints", "DHCP", 15, "IPs distintas obtenidas por DHCP (no manuales)", "El cliente aún no obtiene una concesión (una IP manual no acredita DHCP).", "pc-c1", "Habilita DHCP y pulsa Solicitar DHCP.") });
                checks.push(if params_ok { chk_ok("m06-c-par", "constraints", "Parámetros", 15, "Parámetros gateway y DNS correctos en clientes", "Gateway 192.168.30.1 y DNS 192.168.30.10 correctos.", "srv-1") } else { chk_pend("m06-c-par", "constraints", "Parámetros", 15, "Parámetros gateway y DNS correctos en clientes", "Verifica gateway 192.168.30.1 y DNS 192.168.30.10.", "srv-1", "Revisa los parámetros del ámbito DHCP.") });
                checks.push(self.check_ev("m06-e-dhcp", "Evidencias", 6, "Evidencia práctica: concesión DHCP registrada", |e| e.kind == "dhcp" && e.ok && (e.src_id == "pc-c1" || e.src_id == "pc-c2"), "Ejecuta Solicitar DHCP o dhcp renew.", "pc-c1", ""));
                checks.push(self.check_ev("m06-e-ip", "Evidencias", 7, "Evidencia práctica: ping por IP hacia SRV-1", |e| pair(e, "ping", "pc-c1", "srv-1", true) || pair(e, "ping", "pc-c2", "srv-1", true), "Ejecuta ping hacia 192.168.30.10.", "pc-c1", ""));
                checks.push(self.check_ev("m06-e-dns", "Evidencias", 7, "Evidencia práctica: nslookup portal.sala.example", |e| e.kind == "dns" && e.ok && e.host == "portal.sala.example", "Ejecuta nslookup portal.sala.example.", "srv-1", ""));
            }
            "redes-m07" => {
                let p1 = self.find_node("pc-1"); let p2 = self.find_node("pc-2");
                let dup = self.duplicate_ipv6();
                let valid = p1.zip(p2).map(|(x, y)| same_ipv6_prefix64(&x.ipv6, "2001:db8:10::1") && same_ipv6_prefix64(&y.ipv6, "2001:db8:10::1")).unwrap_or(false);
                let (v6_ok, v6_msg) = probe.ping_ipv6("pc-1", "pc-2", false);
                let (v4_ok, v4_msg) = probe.ping_ipv4("pc-1", "pc-2", false);

                checks.push(if dup.is_some() {
                    chk_blk("m07-f-v6", "functioning", "IPv6", 25, "Comunicación IPv6 operativa (NDP + ICMPv6)", "Duplicado IPv6 detectado por DAD (formas equivalentes).", "pc-2", "Asigna direcciones IPv6 únicas (DAD limpio).", "Cambia la IPv6 de PC-2, p. ej. 2001:db8:10::20.")
                } else if v6_ok {
                    chk_ok("m07-f-v6", "functioning", "IPv6", 25, "Comunicación IPv6 operativa (NDP + ICMPv6)", "ICMPv6 Echo Reply recibido.", "pc-2")
                } else {
                    chk_pend("m07-f-v6", "functioning", "IPv6", 25, "Comunicación IPv6 operativa (NDP + ICMPv6)", &v6_msg, "pc-2", "Revisa prefijo 2001:db8:10::/64 y enlaces.")
                });
                checks.push(if v4_ok { chk_ok("m07-f-v4", "functioning", "IPv4", 15, "Continuidad del servicio IPv4 (doble pila)", "IPv4 sigue operativo.", "pc-1") } else { chk_pend("m07-f-v4", "functioning", "IPv4", 15, "Continuidad del servicio IPv4 (doble pila)", &v4_msg, "pc-1", "No rompas la configuración IPv4 existente.") });
                checks.push(if valid { chk_ok("m07-c-v6", "constraints", "IPv6", 15, "Direcciones IPv6 válidas dentro de 2001:db8:10::/64", "Prefijo /64 válido (se aceptan formas equivalentes).", "pc-2") } else { chk_pend("m07-c-v6", "constraints", "IPv6", 15, "Direcciones IPv6 válidas dentro de 2001:db8:10::/64", "Configura direcciones en 2001:db8:10::/64.", "pc-2", "Ejemplo: 2001:db8:10::20.") });
                checks.push(if dup.is_none() { chk_ok("m07-c-dad", "constraints", "IPv6", 15, "Sin direcciones IPv6 duplicadas (DAD limpio)", "Sin conflictos DAD.", "pc-2") } else { chk_pend("m07-c-dad", "constraints", "IPv6", 15, "Sin direcciones IPv6 duplicadas (DAD limpio)", &format!("Conflicto DAD en {} (equivalente expandida/comprimida).", dup.as_deref().unwrap_or("")), "pc-2", "Asigna una IPv6 distinta a PC-2.") });
                checks.push(self.check_ev("m07-e-v6", "Evidencias", 10, "Evidencia práctica: ping6 exitoso PC-1 ↔ PC-2", |e| pair(e, "ping6", "pc-1", "pc-2", true), "Ejecuta Enviar ping6 entre PC-1 y PC-2.", "pc-1", if dup.is_some() { "Resuelve primero el duplicado IPv6." } else { "" }));
                checks.push(self.check_ev("m07-e-v4", "Evidencias", 10, "Evidencia práctica: ping IPv4 exitoso PC-1 ↔ PC-2", |e| pair(e, "ping", "pc-1", "pc-2", true), "Ejecuta Enviar ping (IPv4) entre PC-1 y PC-2.", "pc-1", ""));
            }
            "redes-m08" => {
                let (v10, r10) = probe.ping_ipv4("pc-adm1", "pc-adm2", false);
                let (srv_ok, _) = probe.ping_ipv4("pc-adm1", "srv-ofi", false);
                let dns_res = probe.resolve_dns("pc-adm1", "intranet.oficina.example", false);
                let (iso_fail, _) = probe.ping_ipv4("pc-adm1", "pc-vis1", false);
                let c2 = self.find_node("pc-adm2");
                let dhcp_ok = c2.map(|c| c.ip_source == "dhcp" && !c.ip.is_empty() && same_subnet(&c.ip, c.prefix, "192.168.10.1", 24)).unwrap_or(false);

                checks.push(if v10 { chk_ok("m08-f-v10", "functioning", "Administración", 20, "Conectividad interna de Administración (VLAN 10)", "VLAN 10 operativa entre switches.", "pc-adm2") } else { chk_pend("m08-f-v10", "functioning", "Administración", 20, "Conectividad interna de Administración (VLAN 10)", &r10, "lnk-trunk", "Revisa troncal VLAN 10, puerto de acceso y DHCP en PC-Adm2.") });
                checks.push(if !srv_ok {
                    chk_blk("m08-f-dns", "functioning", "Servicio DNS", 20, "Servicio DNS intranet.oficina.example operativo", "Sin conectividad hacia SRV-Oficina; DNS no verificable.", "srv-ofi", "Restaura primero conectividad VLAN 10 hacia SRV-Oficina (192.168.10.5).", "Corrige el troncal/puerto y luego configura el registro DNS.")
                } else if dns_res.as_ref().map(|ip| ip == "192.168.10.5").unwrap_or(false) {
                    chk_ok("m08-f-dns", "functioning", "Servicio DNS", 20, "Servicio DNS intranet.oficina.example operativo", "Resuelto a 192.168.10.5.", "srv-ofi")
                } else {
                    chk_pend("m08-f-dns", "functioning", "Servicio DNS", 20, "Servicio DNS intranet.oficina.example operativo", "La IP responde pero el nombre intranet.oficina.example no resuelve a 192.168.10.5.", "srv-ofi", "Revisa DNS en PC-Adm1 (192.168.10.5) y registro A en SRV-Oficina.")
                });
                checks.push(if !iso_fail { chk_ok("m08-c-iso", "constraints", "Aislamiento", 15, "Visitantes (VLAN 20) aislado de Administración (VLAN 10)", "Aislamiento correcto.", "pc-vis1") } else { chk_pend("m08-c-iso", "constraints", "Aislamiento", 15, "Visitantes (VLAN 20) aislado de Administración (VLAN 10)", "Visitantes no debe alcanzar VLAN 10.", "pc-vis1", "Mantén VLAN 20 separada de VLAN 10.") });
                checks.push(if dhcp_ok { chk_ok("m08-c-dhcp", "constraints", "Servicio DHCP", 15, "Servicio DHCP activo y sin conflictos en PC-Adm2", "Concesión DHCP válida en PC-Adm2.", "pc-adm2") } else { chk_pend("m08-c-dhcp", "constraints", "Servicio DHCP", 15, "Servicio DHCP activo y sin conflictos en PC-Adm2", "PC-Adm2 debe obtener IP válida por DHCP en 192.168.10.0/24.", "pc-adm2", "Activa DHCP en SRV-Oficina y renueva PC-Adm2.") });

                checks.push(self.check_ev("m08-e-v10", "Evidencias", 5, "Evidencia práctica: ping Administración OK", |e| pair(e, "ping", "pc-adm1", "pc-adm2", true), "Ejecuta ping entre PC-Adm1 y PC-Adm2.", "pc-adm1", ""));
                checks.push(self.check_ev("m08-e-iso", "Evidencias", 5, "Evidencia práctica: aislamiento Visitantes comprobado", |e| pair(e, "ping", "pc-adm1", "pc-vis1", false) || pair(e, "ping", "pc-adm2", "pc-vis1", false), "Ejecuta ping hacia PC-Vis1 y confirma el fallo.", "pc-vis1", ""));
                checks.push(self.check_ev("m08-e-dhcp", "Evidencias", 5, "Evidencia práctica: DHCP verificado en PC-Adm2", |e| e.kind == "dhcp" && e.ok && e.src_id == "pc-adm2", "Ejecuta Solicitar DHCP en PC-Adm2.", "pc-adm2", ""));
                checks.push(self.check_ev("m08-e-dns", "Evidencias", 5, "Evidencia práctica: nslookup intranet.oficina.example", |e| e.kind == "dns" && e.ok && e.host == "intranet.oficina.example", "Ejecuta nslookup intranet.oficina.example.", "srv-ofi", if !srv_ok { "Restaura conectividad VLAN 10 hacia SRV-Oficina." } else { "" }));
            }
            _ => {}
        }

        // Interpretación (10 pts = 5 + 5)
        let ok_a = !corr_a.is_empty() && interp_a.trim() == corr_a;
        let ok_b = !corr_b.is_empty() && interp_b.trim() == corr_b;
        checks.push(if ok_a { chk_ok("ev-interp-1", "evidence", "Interpretación", 5, "Interpretación de evidencia (pregunta 1)", "Interpretación correcta.", "") } else { chk_pend("ev-interp-1", "evidence", "Interpretación", 5, "Interpretación de evidencia (pregunta 1)", "Selecciona y justifica la respuesta con evidencia del simulador.", "", "Revisa la salida del simulador.") });
        checks.push(if ok_b { chk_ok("ev-interp-2", "evidence", "Interpretación", 5, "Interpretación de evidencia (pregunta 2)", "Interpretación correcta.", "") } else { chk_pend("ev-interp-2", "evidence", "Interpretación", 5, "Interpretación de evidencia (pregunta 2)", "Selecciona y justifica la respuesta con evidencia del simulador.", "", "Revisa la salida del simulador.") });

        let f_pts: u32 = checks.iter().filter(|c| c.section == "functioning").map(|c| c.points).sum();
        let c_pts: u32 = checks.iter().filter(|c| c.section == "constraints").map(|c| c.points).sum();
        let e_prac: u32 = checks.iter().filter(|c| c.section == "evidence" && c.group != "Interpretación").map(|c| c.points).sum();
        let e_int: u32 = checks.iter().filter(|c| c.section == "evidence" && c.group == "Interpretación").map(|c| c.points).sum();
        let e_pts = e_prac + e_int;
        let total = f_pts + c_pts + e_pts;
        let passed = total >= 70 && f_pts >= 30 && c_pts >= 20 && e_prac >= 10;
        let checks_json = checks.iter().map(|c| c.to_json()).collect::<Vec<_>>().join(",");
        let act_ver = format!("{}-v{}", self.module_id, CONTRACT_VERSION);

        format!(
            "{{\"ok\":true,\"engine\":\"rust-wasm\",\"schemaVersion\":{},\"contractVersion\":{},\"activityVersion\":{},\"moduleId\":{},\"variantId\":{},\"topologyRev\":{},\"total\":{},\"max\":100,\"percent\":{},\"passed\":{},\"sections\":{{\"functioning\":{{\"points\":{},\"max\":40,\"label\":\"Funcionamiento\"}},\"constraints\":{{\"points\":{},\"max\":30,\"label\":\"Restricciones de red\"}},\"evidence\":{{\"points\":{},\"max\":30,\"practical\":{},\"practicalMax\":20,\"interpretive\":{},\"interpretiveMax\":10,\"label\":\"Evidencias de verificación\"}}}},\"checks\":[{}]}}",
            CONTRACT_VERSION, CONTRACT_VERSION, json_escape(&act_ver), json_escape(&self.module_id), json_escape(&self.variant_id),
            self.topology_rev, total, total, if passed { "true" } else { "false" },
            f_pts, c_pts, e_pts, e_prac, e_int, checks_json
        )
    }

    pub fn state_json(&self) -> String {
        let nodes_j = self.nodes.iter().map(|n| {
            let ifs = n.interfaces.iter().map(|i| format!(
                "{{\"id\":{},\"name\":{},\"ip\":{},\"prefix\":{},\"up\":{}}}",
                json_escape(&i.id), json_escape(&i.name), json_escape(&i.ip), i.prefix, if i.up { "true" } else { "false" }
            )).collect::<Vec<_>>().join(",");
            let rts = n.static_routes.iter().map(|r| format!(
                "{{\"dst\":{},\"prefix\":{},\"nextHop\":{}}}",
                json_escape(&r.dst), r.prefix, json_escape(&r.next_hop)
            )).collect::<Vec<_>>().join(",");
            let dhcp_j = match &n.dhcp {
                Some(d) => {
                    let leases = d.leases.iter().map(|(k, v)| format!("{}:{}", json_escape(k), json_escape(v))).collect::<Vec<_>>().join(",");
                    format!(
                        "{{\"enabled\":{},\"poolStart\":{},\"poolEnd\":{},\"prefix\":{},\"gateway\":{},\"dns\":{},\"leases\":{{{}}}}}",
                        if d.enabled { "true" } else { "false" }, json_escape(&d.pool_start), json_escape(&d.pool_end),
                        d.prefix, json_escape(&d.gateway), json_escape(&d.dns), leases
                    )
                }
                None => "null".into(),
            };
            let dns_j = match &n.dns_cfg {
                Some(d) => {
                    let recs = d.records.iter().map(|(k, v)| format!("{}:{}", json_escape(k), json_escape(v))).collect::<Vec<_>>().join(",");
                    format!("{{\"enabled\":{},\"records\":{{{}}}}}", if d.enabled { "true" } else { "false" }, recs)
                }
                None => "null".into(),
            };
            let arp_j = n.arp_cache.iter().map(|(k, v)| format!("{}:{}", json_escape(k), json_escape(v))).collect::<Vec<_>>().join(",");
            let mac_j = n.mac_table.iter().map(|(k, v)| format!("{}:{}", json_escape(k), json_escape(v))).collect::<Vec<_>>().join(",");
            format!(
                "{{\"id\":{},\"type\":{},\"label\":{},\"mac\":{},\"ip\":{},\"prefix\":{},\"gateway\":{},\"dns\":{},\"ipSource\":{},\"ipv6\":{},\"vlan\":{},\"x\":{},\"y\":{},\"interfaces\":[{}],\"staticRoutes\":[{}],\"dhcp\":{},\"dnsConfig\":{},\"arpCache\":{{{}}},\"macTable\":{{{}}}}}",
                json_escape(&n.id), json_escape(&n.kind), json_escape(&n.label), json_escape(&n.mac),
                json_escape(&n.ip), n.prefix, json_escape(&n.gateway), json_escape(&n.dns),
                json_escape(&n.ip_source), json_escape(&n.ipv6), n.vlan, n.x, n.y,
                ifs, rts, dhcp_j, dns_j, arp_j, mac_j
            )
        }).collect::<Vec<_>>().join(",");

        let links_j = self.links.iter().map(|l| {
            let allowed = l.allowed_vlans.iter().map(|v| v.to_string()).collect::<Vec<_>>().join(",");
            format!(
                "{{\"id\":{},\"from\":{},\"to\":{},\"fromPort\":{},\"toPort\":{},\"mode\":{},\"vlan\":{},\"allowedVlans\":[{}],\"up\":{}}}",
                json_escape(&l.id), json_escape(&l.from), json_escape(&l.to), json_escape(&l.from_port),
                json_escape(&l.to_port), json_escape(&l.mode), l.vlan, allowed, if l.up { "true" } else { "false" }
            )
        }).collect::<Vec<_>>().join(",");

        let ev_j = self.events.iter().map(|e| format!(
            "{{\"step\":{},\"timestamp\":{},\"protocol\":{},\"type\":{},\"label\":{},\"from\":{},\"to\":{},\"sent\":{},\"received\":{},\"linkId\":{},\"reason\":{},\"vlan\":{},\"ttl\":{}}}",
            e.step, json_escape(&format!("00:00:{:02}", e.step)), json_escape(&e.proto), json_escape(&e.kind),
            json_escape(&e.kind), json_escape(&e.from), json_escape(&e.to), json_escape(&e.from),
            json_escape(&e.to), json_escape(&e.link_id), json_escape(&e.reason), e.vlan, e.ttl
        )).collect::<Vec<_>>().join(",");

        let log_j = self.evidence_log.iter().map(|e| format!(
            "{{\"kind\":{},\"srcId\":{},\"dstId\":{},\"host\":{},\"ok\":{},\"hasArp\":{},\"cacheHit\":{},\"topologyRev\":{},\"cmd\":{}}}",
            json_escape(&e.kind), json_escape(&e.src_id), json_escape(&e.dst_id), json_escape(&e.host),
            if e.ok { "true" } else { "false" }, if e.has_arp { "true" } else { "false" },
            if e.cache_hit { "true" } else { "false" }, e.topology_rev, json_escape(&e.cmd)
        )).collect::<Vec<_>>().join(",");

        format!(
            "{{\"ok\":true,\"engine\":\"rust-wasm\",\"contractVersion\":{},\"moduleId\":{},\"variantId\":{},\"topologyRev\":{},\"nodes\":[{}],\"links\":[{}],\"evidenceLog\":[{}],\"simulation\":{{\"status\":{},\"sourceId\":{},\"targetId\":{},\"summary\":{},\"events\":[{}]}}}}",
            CONTRACT_VERSION, json_escape(&self.module_id), json_escape(&self.variant_id), self.topology_rev,
            nodes_j, links_j, log_j, json_escape(&self.last_status), json_escape(&self.last_src),
            json_escape(&self.last_dst), json_escape(&self.last_summary), ev_j
        )
    }

    pub fn parse_vlans_csv(raw: &str) -> Vec<u16> {
        let mut out = Vec::new();
        for part in raw.split(',') {
            let trimmed = part.trim();
            if let Ok(v) = trimmed.parse::<u16>() {
                if v > 0 && v < 4095 && !out.contains(&v) {
                    out.push(v);
                }
            }
        }
        out
    }

    pub fn add_node(&mut self, kind: &str, label: &str, x: i32, y: i32) -> Result<String, String> {
        let k = kind.trim().to_ascii_lowercase();
        let prefix = match k.as_str() {
            "pc" => "pc",
            "switch" => "sw",
            "router" => "r",
            "server" => "srv",
            _ => return Err(format!("Tipo de equipo no soportado: {}", kind)),
        };
        let mut num = self.nodes.len() + 1;
        let mut id = format!("{}-{}", prefix, num);
        while self.node_idx(&id).is_some() {
            num += 1;
            id = format!("{}-{}", prefix, num);
        }
        let m = self.next_mac;
        self.next_mac += 1;
        let mac = format!("02:00:00:00:{:02X}:{:02X}", (m >> 8) & 0xFF, m & 0xFF);
        let lbl = if label.trim().is_empty() {
            format!("{}-{}", k.to_ascii_uppercase(), num)
        } else {
            label.trim().to_string()
        };
        self.nodes.push(make_dev(&id, &k, &lbl, &mac, x, y));
        Ok(id)
    }

    pub fn remove_node(&mut self, id: &str) -> Result<(), String> {
        let Some(idx) = self.node_idx(id) else {
            return Err(format!("Equipo no encontrado: {}", id));
        };
        self.nodes.remove(idx);
        self.links.retain(|l| l.from != id && l.to != id);
        self.bump_rev();
        Ok(())
    }

    pub fn move_node(&mut self, id: &str, x: i32, y: i32) -> Result<(), String> {
        let Some(idx) = self.node_idx(id) else {
            return Err(format!("Equipo no encontrado: {}", id));
        };
        self.nodes[idx].x = x;
        self.nodes[idx].y = y;
        Ok(())
    }

    #[allow(clippy::too_many_arguments)]
    pub fn set_node_cfg(
        &mut self,
        id: &str,
        label: &str,
        ip: &str,
        prefix: u8,
        gw: &str,
        dns: &str,
        ip_source: &str,
        ipv6: &str,
        vlan: u16,
    ) -> Result<(), String> {
        let Some(idx) = self.node_idx(id) else {
            return Err(format!("Equipo no encontrado: {}", id));
        };
        let ip_t = ip.trim();
        if !ip_t.is_empty() && parse_ipv4(ip_t).is_none() {
            return Err(format!("IPv4 inválida: {}", ip_t));
        }
        if !ip_t.is_empty() && prefix > 32 {
            return Err(format!("Prefijo inválido: /{}", prefix));
        }
        let gw_t = gw.trim();
        if !gw_t.is_empty() && parse_ipv4(gw_t).is_none() {
            return Err(format!("Gateway inválido: {}", gw_t));
        }
        let v6_t = ipv6.trim();
        if !v6_t.is_empty() && expand_ipv6(v6_t).is_none() {
            return Err(format!("Dirección IPv6 inválida: {}", v6_t));
        }
        let src_t = if ip_source.trim() == "dhcp" { "dhcp" } else { "static" };
        let dns_t = dns.trim();
        let net_changed = self.nodes[idx].ip != ip_t
            || self.nodes[idx].prefix != prefix
            || self.nodes[idx].gateway != gw_t
            || self.nodes[idx].dns != dns_t
            || self.nodes[idx].ip_source != src_t
            || self.nodes[idx].ipv6 != v6_t
            || (vlan > 0 && self.nodes[idx].vlan != vlan);
        if !label.trim().is_empty() {
            self.nodes[idx].label = label.trim().to_string();
        }
        self.nodes[idx].ip = ip_t.to_string();
        self.nodes[idx].prefix = prefix;
        self.nodes[idx].gateway = gw_t.to_string();
        self.nodes[idx].dns = dns_t.to_string();
        self.nodes[idx].ip_source = src_t.to_string();
        self.nodes[idx].ipv6 = v6_t.to_string();
        if vlan > 0 {
            self.nodes[idx].vlan = vlan;
        }
        if net_changed {
            self.bump_rev();
        }
        Ok(())
    }

    pub fn connect_ports(
        &mut self,
        from: &str,
        from_port: &str,
        to: &str,
        to_port: &str,
        mode: &str,
        vlan: u16,
        allowed_csv: &str,
    ) -> Result<String, String> {
        if from == to {
            return Err("No puedes conectar un equipo consigo mismo.".into());
        }
        if self.node_idx(from).is_none() || self.node_idx(to).is_none() {
            return Err("Equipo de origen o destino no encontrado.".into());
        }
        let fp = if from_port.trim().is_empty() { "Fa0/1" } else { from_port.trim() };
        let tp = if to_port.trim().is_empty() { "Fa0/1" } else { to_port.trim() };
        let busy = self.links.iter().any(|l| {
            (l.from == from && l.from_port == fp)
                || (l.to == from && l.to_port == fp)
                || (l.from == to && l.from_port == tp)
                || (l.to == to && l.to_port == tp)
        });
        if busy {
            return Err("Uno de los puertos seleccionados ya está ocupado.".into());
        }
        let mut ln = self.next_link;
        let mut id = format!("lnk-{}", ln);
        while self.find_link(&id).is_some() {
            ln += 1;
            id = format!("lnk-{}", ln);
        }
        self.next_link = ln + 1;
        let m = if mode.trim() == "trunk" { "trunk" } else { "access" };
        let v = if vlan == 0 { 1 } else { vlan };
        let allowed = if m == "trunk" { Self::parse_vlans_csv(allowed_csv) } else { vec![] };
        self.links.push(make_link(&id, from, to, fp, tp, m, v, allowed));
        self.bump_rev();
        Ok(id)
    }

    pub fn set_link_cfg(&mut self, link_id: &str, mode: &str, vlan: u16, allowed_csv: &str, up: bool) -> Result<(), String> {
        let Some(lnk) = self.links.iter_mut().find(|l| l.id == link_id) else {
            return Err(format!("Enlace no encontrado: {}", link_id));
        };
        let m = if mode.trim() == "trunk" { "trunk" } else { "access" };
        lnk.mode = m.into();
        if vlan > 0 {
            lnk.vlan = vlan;
        }
        if m == "trunk" {
            lnk.allowed_vlans = Self::parse_vlans_csv(allowed_csv);
        } else {
            lnk.allowed_vlans.clear();
        }
        lnk.up = up;
        self.bump_rev();
        Ok(())
    }

    pub fn disconnect_link(&mut self, link_id: &str) -> Result<(), String> {
        let before = self.links.len();
        self.links.retain(|l| l.id != link_id);
        if self.links.len() == before {
            return Err(format!("Enlace no encontrado: {}", link_id));
        }
        self.bump_rev();
        Ok(())
    }

    pub fn set_router_iface(&mut self, node_id: &str, iface_id: &str, ip: &str, prefix: u8, up: bool) -> Result<(), String> {
        let Some(idx) = self.node_idx(node_id) else {
            return Err(format!("Router no encontrado: {}", node_id));
        };
        let Some(iface) = self.nodes[idx].interfaces.iter_mut().find(|i| i.id == iface_id || i.name == iface_id) else {
            return Err(format!("Interfaz no encontrada: {}", iface_id));
        };
        let ip_t = ip.trim();
        if !ip_t.is_empty() && parse_ipv4(ip_t).is_none() {
            return Err(format!("IPv4 inválida: {}", ip_t));
        }
        if !ip_t.is_empty() {
            iface.ip = ip_t.into();
            iface.prefix = prefix;
        }
        iface.up = up;
        self.bump_rev();
        Ok(())
    }

    pub fn add_static_route(&mut self, node_id: &str, dst: &str, prefix: u8, next_hop: &str) -> Result<(), String> {
        let Some(idx) = self.node_idx(node_id) else {
            return Err(format!("Router no encontrado: {}", node_id));
        };
        if parse_ipv4(dst.trim()).is_none() || parse_ipv4(next_hop.trim()).is_none() || prefix > 32 {
            return Err("Red destino, prefijo o next-hop inválidos.".into());
        }
        self.nodes[idx].static_routes.push(StaticRoute {
            dst: dst.trim().into(),
            prefix,
            next_hop: next_hop.trim().into(),
        });
        self.bump_rev();
        Ok(())
    }

    pub fn remove_static_route(&mut self, node_id: &str, route_idx: usize) -> Result<(), String> {
        let Some(idx) = self.node_idx(node_id) else {
            return Err(format!("Router no encontrado: {}", node_id));
        };
        if route_idx >= self.nodes[idx].static_routes.len() {
            return Err("Índice de ruta inválido.".into());
        }
        self.nodes[idx].static_routes.remove(route_idx);
        self.bump_rev();
        Ok(())
    }

    #[allow(clippy::too_many_arguments)]
    pub fn set_dhcp(
        &mut self,
        node_id: &str,
        enabled: bool,
        pool_start: &str,
        pool_end: &str,
        prefix: u8,
        gw: &str,
        dns: &str,
    ) -> Result<(), String> {
        let Some(idx) = self.node_idx(node_id) else {
            return Err(format!("Servidor no encontrado: {}", node_id));
        };
        let mut cfg = self.nodes[idx].dhcp.clone().unwrap_or_default();
        cfg.enabled = enabled;
        if !pool_start.trim().is_empty() { cfg.pool_start = pool_start.trim().into(); }
        if !pool_end.trim().is_empty() { cfg.pool_end = pool_end.trim().into(); }
        if prefix > 0 && prefix <= 32 { cfg.prefix = prefix; }
        if !gw.trim().is_empty() { cfg.gateway = gw.trim().into(); }
        if !dns.trim().is_empty() { cfg.dns = dns.trim().into(); }
        self.nodes[idx].dhcp = Some(cfg);
        self.bump_rev();
        Ok(())
    }

    pub fn set_dns_record(&mut self, node_id: &str, host: &str, ip: &str) -> Result<(), String> {
        let Some(idx) = self.node_idx(node_id) else {
            return Err(format!("Servidor no encontrado: {}", node_id));
        };
        let h = host.trim().to_ascii_lowercase();
        let ip_t = ip.trim();
        if h.is_empty() || parse_ipv4(ip_t).is_none() {
            return Err("Nombre de dominio o IPv4 inválidos.".into());
        }
        let cfg = self.nodes[idx].dns_cfg.get_or_insert_with(|| DnsConfig { enabled: true, records: BTreeMap::new() });
        cfg.enabled = true;
        cfg.records.insert(h, ip_t.into());
        self.bump_rev();
        Ok(())
    }

    pub fn reset_sim(&mut self, clear_caches: bool) {
        self.events.clear();
        self.last_status = "idle".into();
        self.last_summary = "Ejecución reiniciada. Topología conservada.".into();
        if clear_caches {
            for n in &mut self.nodes {
                n.arp_cache.clear();
                n.mac_table.clear();
            }
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub fn restore_node(
        &mut self,
        id: &str,
        kind: &str,
        label: &str,
        ip: &str,
        prefix: u8,
        gw: &str,
        dns: &str,
        ip_source: &str,
        ipv6: &str,
        vlan: u16,
        x: i32,
        y: i32,
    ) {
        if let Some(idx) = self.node_idx(id) {
            let n = &mut self.nodes[idx];
            if !label.is_empty() { n.label = label.into(); }
            n.ip = ip.into();
            n.prefix = if prefix == 0 { 24 } else { prefix };
            n.gateway = gw.into();
            n.dns = dns.into();
            n.ip_source = if ip_source == "dhcp" { "dhcp".into() } else { "static".into() };
            n.ipv6 = ipv6.into();
            n.vlan = if vlan == 0 { 1 } else { vlan };
            n.x = x;
            n.y = y;
        } else {
            let mut d = make_dev(id, kind, label, "02:00:00:00:EE:01", x, y);
            d.ip = ip.into();
            d.prefix = if prefix == 0 { 24 } else { prefix };
            d.gateway = gw.into();
            d.dns = dns.into();
            d.ip_source = if ip_source == "dhcp" { "dhcp".into() } else { "static".into() };
            d.ipv6 = ipv6.into();
            d.vlan = if vlan == 0 { 1 } else { vlan };
            self.nodes.push(d);
        }
    }

    pub fn clear_links(&mut self) {
        self.links.clear();
    }

    #[allow(clippy::too_many_arguments)]
    pub fn restore_link(
        &mut self,
        id: &str,
        from: &str,
        to: &str,
        from_port: &str,
        to_port: &str,
        mode: &str,
        vlan: u16,
        allowed_csv: &str,
        up: bool,
    ) {
        let m = if mode == "trunk" { "trunk" } else { "access" };
        let allowed = if m == "trunk" { Self::parse_vlans_csv(allowed_csv) } else { vec![] };
        self.links.push(LinkV2 {
            id: id.into(),
            from: from.into(),
            to: to.into(),
            from_port: from_port.into(),
            to_port: to_port.into(),
            mode: m.into(),
            vlan: if vlan == 0 { 1 } else { vlan },
            allowed_vlans: allowed,
            up,
        });
    }

    pub fn clear_evidence(&mut self) {
        self.evidence_log.clear();
    }

    #[allow(clippy::too_many_arguments)]
    pub fn restore_evidence(
        &mut self,
        kind: &str,
        src_id: &str,
        dst_id: &str,
        host: &str,
        ok: bool,
        has_arp: bool,
        cache_hit: bool,
        topology_rev: u32,
        cmd: &str,
    ) {
        self.evidence_log.push(EvidenceEntry {
            kind: kind.into(),
            src_id: src_id.into(),
            dst_id: dst_id.into(),
            host: host.into(),
            ok,
            has_arp,
            cache_hit,
            topology_rev,
            cmd: cmd.into(),
        });
    }

    pub fn set_rev(&mut self, rev: u32) {
        self.topology_rev = rev.max(1);
    }

    pub fn clear_router_routes(&mut self, node_id: &str) {
        if let Some(idx) = self.node_idx(node_id) {
            self.nodes[idx].static_routes.clear();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn node_mut<'a>(e: &'a mut LabEngineV2, id: &str) -> &'a mut DeviceV2 {
        let idx = e.node_idx(id).unwrap();
        &mut e.nodes[idx]
    }

    #[test]
    fn m01_partial_blocked_complete_and_disconnect() {
        let mut e = LabEngineV2::new();
        e.load_lab("redes-m01", "A").unwrap();
        let ev0 = e.evaluate_json("", "");
        assert!(ev0.contains("Falta conectar PC-3"));
        assert!(ev0.contains("Revisa la dirección o el prefijo de PC-2"));
        assert!(ev0.contains("\"status\":\"blocked\""));
        // Reparar IP PC-2 + conectar y configurar PC-3 en puerto equivalente Fa0/7
        node_mut(&mut e, "pc-2").ip = "192.168.10.20".into();
        node_mut(&mut e, "pc-3").ip = "192.168.10.30".into();
        e.links.push(make_link("lnk-3", "pc-3", "sw-0", "Fa0/1", "Fa0/7", "access", 1, vec![]));
        e.bump_rev();
        assert!(e.ping_ipv4("pc-1", "pc-2", true).0);
        assert!(e.ping_ipv4("pc-1", "pc-3", true).0);
        let ev100 = e.evaluate_json("a", "b");
        assert!(ev100.contains("\"total\":100"), "expected 100 got {}", ev100);
        // Desconectar PC-3 -> pierde puntos y queda bloqueado
        e.links.retain(|l| l.id != "lnk-3");
        e.bump_rev();
        let ev_drop = e.evaluate_json("a", "b");
        assert!(!ev_drop.contains("\"total\":100"));
        assert!(ev_drop.contains("Falta conectar PC-3"));
    }

    #[test]
    fn m02_evidence_non_destructive_and_invalidated_on_change() {
        let mut e = LabEngineV2::new();
        e.load_lab("redes-m02", "A").unwrap();
        e.links.push(make_link("lnk-2", "sw-0", "pc-2", "Fa0/2", "Fa0/1", "access", 1, vec![]));
        e.bump_rev();
        // La evaluación NO llena la caché ARP visible
        let _ = e.evaluate_json("a", "b");
        assert!(e.find_node("pc-1").unwrap().arp_cache.is_empty());
        // Primer ping: ARP (90: falta 2.º ping de 10 pts con caché); segundo: cache hit -> 100%
        assert!(e.ping_ipv4("pc-1", "pc-2", true).0);
        let ev1 = e.evaluate_json("a", "b");
        assert!(ev1.contains("\"total\":90"), "expected 90 after 1st ping got {}", ev1);
        assert!(e.ping_ipv4("pc-1", "pc-2", true).0);
        let ev2 = e.evaluate_json("a", "b");
        assert!(ev2.contains("\"total\":100"), "expected 100 after 2nd ping got {}", ev2);
        // Mutación invalida evidencia
        e.bump_rev();
        assert!(e.evaluate_json("a", "b").contains("Obsoleta"));
    }

    #[test]
    fn m03_overlap_rejected_even_when_ping_works() {
        let mut e = LabEngineV2::new();
        e.load_lab("redes-m03", "A").unwrap();
        for (id, ip, p) in [("pc-a1", "10.20.0.10", 26), ("pc-a2", "10.20.0.11", 26), ("pc-b1", "10.20.0.30", 27), ("pc-b2", "10.20.0.31", 27)] {
            let n = node_mut(&mut e, id);
            n.ip = ip.into(); n.prefix = p;
        }
        e.bump_rev();
        let ev = e.evaluate_json("a", "b");
        assert!(ev.contains("Solapamiento de subredes"));
        // Plan válido equivalente (/26 + /27 en 10.20.0.128)
        for (id, ip, p) in [("pc-b1", "10.20.0.130", 27), ("pc-b2", "10.20.0.131", 27)] {
            let n = node_mut(&mut e, id);
            n.ip = ip.into(); n.prefix = p;
        }
        e.bump_rev();
        assert!(e.ping_ipv4("pc-a1", "pc-a2", true).0);
        assert!(e.ping_ipv4("pc-b1", "pc-b2", true).0);
        assert!(e.evaluate_json("a", "b").contains("\"total\":100"));
    }

    #[test]
    fn m04_missing_return_route_detected() {
        let mut e = LabEngineV2::new();
        e.load_lab("redes-m04", "A").unwrap();
        node_mut(&mut e, "r-sur").interfaces[1].up = true;
        node_mut(&mut e, "r-norte").static_routes.push(StaticRoute { dst: "192.168.2.0".into(), prefix: 24, next_hop: "10.0.0.2".into() });
        e.bump_rev();
        let (ok, msg) = e.ping_ipv4("pc-norte", "pc-sur", true);
        assert!(!ok && msg.contains("NO_RETURN"), "got {}", msg);
        node_mut(&mut e, "r-sur").static_routes.push(StaticRoute { dst: "192.168.1.0".into(), prefix: 24, next_hop: "10.0.0.1".into() });
        e.bump_rev();
        assert!(e.ping_ipv4("pc-norte", "pc-sur", true).0);
        assert!(e.ping_ipv4("pc-sur", "pc-norte", true).0);
        assert!(e.evaluate_json("b", "a").contains("\"total\":100"));
    }

    #[test]
    fn m05_missing_vlan20_keeps_vlan10_working() {
        let mut e = LabEngineV2::new();
        e.load_lab("redes-m05", "A").unwrap();
        e.links.iter_mut().find(|l| l.id == "l-v10-b").unwrap().vlan = 10;
        e.bump_rev();
        assert!(e.ping_ipv4("pc-v10-a", "pc-v10-b", true).0);
        assert!(!e.ping_ipv4("pc-v20-a", "pc-v20-b", true).0);
        let ev = e.evaluate_json("a", "a");
        assert!(ev.contains("Falta VLAN 20 en el troncal lnk-trunk") || ev.contains("Falta permitir VLAN 20"));
        e.links.iter_mut().find(|l| l.id == "lnk-trunk").unwrap().allowed_vlans = vec![10, 20];
        e.bump_rev();
        assert!(e.ping_ipv4("pc-v10-a", "pc-v10-b", true).0);
        assert!(e.ping_ipv4("pc-v20-a", "pc-v20-b", true).0);
        assert!(!e.ping_ipv4("pc-v10-a", "pc-v20-b", true).0);
        assert!(e.evaluate_json("a", "a").contains("\"total\":100"));
    }

    #[test]
    fn m06_manual_ip_rejected_and_dns_states_distinct() {
        let mut e = LabEngineV2::new();
        e.load_lab("redes-m06", "A").unwrap();
        node_mut(&mut e, "pc-c1").ip = "192.168.30.50".into();
        node_mut(&mut e, "pc-c1").ip_source = "static".into();
        assert!(e.evaluate_json("a", "b").contains("no acredita DHCP"));
        node_mut(&mut e, "srv-1").dhcp.as_mut().unwrap().enabled = true;
        e.bump_rev();
        assert!(e.dhcp_renew("pc-c1", true).is_ok());
        assert!(e.dhcp_renew("pc-c2", true).is_ok());
        assert!(e.ping_ipv4("pc-c1", "srv-1", true).0);
        assert!(e.evaluate_json("a", "b").contains("La IP responde pero el nombre no se resuelve"));
        node_mut(&mut e, "srv-1").dns_cfg.as_mut().unwrap().records.insert("portal.sala.example".into(), "192.168.30.99".into());
        assert!(e.evaluate_json("a", "b").contains("dirección incorrecta"));
        node_mut(&mut e, "srv-1").dns_cfg.as_mut().unwrap().records.insert("portal.sala.example".into(), "192.168.30.10".into());
        assert!(e.resolve_dns("pc-c1", "portal.sala.example", true).is_ok());
        assert!(e.evaluate_json("a", "b").contains("\"total\":100"));
    }

    #[test]
    fn m07_ipv6_duplicate_expanded_vs_compressed_and_dual_stack() {
        let mut e = LabEngineV2::new();
        e.load_lab("redes-m07", "A").unwrap();
        assert!(e.duplicate_ipv6().is_some());
        assert!(e.evaluate_json("a", "b").contains("DAD"));
        node_mut(&mut e, "pc-2").ipv6 = "2001:0db8:0010:0000:0000:0000:0000:0020".into();
        e.bump_rev();
        assert!(e.duplicate_ipv6().is_none());
        assert!(e.ping_ipv6("pc-1", "pc-2", true).0);
        assert!(e.ping_ipv4("pc-1", "pc-2", true).0);
        assert!(e.evaluate_json("a", "b").contains("\"total\":100"));
    }

    #[test]
    fn m08_variants_a_and_b_blocked_dns_and_full_100() {
        let mut a = LabEngineV2::new();
        a.load_lab("redes-m08", "A").unwrap();
        assert!(a.evaluate_json("", "").contains("\"status\":\"blocked\""));
        a.links.iter_mut().find(|l| l.id == "lnk-trunk").unwrap().allowed_vlans = vec![10, 20];
        let s = a.node_idx("srv-ofi").unwrap();
        a.nodes[s].dhcp.as_mut().unwrap().enabled = true;
        a.nodes[s].dns_cfg.as_mut().unwrap().records.insert("intranet.oficina.example".into(), "192.168.10.5".into());
        a.bump_rev();
        assert!(a.dhcp_renew("pc-adm2", true).is_ok());
        assert!(a.ping_ipv4("pc-adm1", "pc-adm2", true).0);
        assert!(!a.ping_ipv4("pc-adm1", "pc-vis1", true).0);
        assert!(a.resolve_dns("pc-adm1", "intranet.oficina.example", true).is_ok());
        assert!(a.evaluate_json("a", "b").contains("\"total\":100"));

        let mut b = LabEngineV2::new();
        b.load_lab("redes-m08", "B").unwrap();
        b.links.iter_mut().find(|l| l.id == "l-a2").unwrap().vlan = 10;
        let sb = b.node_idx("srv-ofi").unwrap();
        b.nodes[sb].dns_cfg.as_mut().unwrap().records.insert("intranet.oficina.example".into(), "192.168.10.5".into());
        node_mut(&mut b, "pc-adm1").dns = "192.168.10.5".into();
        b.bump_rev();
        assert!(b.dhcp_renew("pc-adm2", true).is_ok());
        assert!(b.ping_ipv4("pc-adm1", "pc-adm2", true).0);
        assert!(!b.ping_ipv4("pc-adm1", "pc-vis1", true).0);
        assert!(b.resolve_dns("pc-adm1", "intranet.oficina.example", true).is_ok());
        assert!(b.evaluate_json("a", "b").contains("\"total\":100"));
    }
}
