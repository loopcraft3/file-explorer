import { useState, useRef, useEffect, useCallback } from "react";

// ── ID generator ──────────────────────────────────────────────
let _id = 0;
const uid = () => `n${++_id}_${Math.random().toString(36).slice(2, 7)}`;

// ── Initial demo tree ─────────────────────────────────────────
const mkFile = (name) => ({ id: uid(), name, type: "file" });
const mkFolder = (name, children = [], open = false) => ({
  id: uid(), name, type: "folder", isOpen: open, children,
});

const INITIAL_TREE = [
  mkFolder("src", [
    mkFolder("components", [
      mkFile("Button.tsx"),
      mkFile("Tree.tsx"),
      mkFile("TreeNode.tsx"),
    ], true),
    mkFile("App.tsx"),
    mkFile("main.tsx"),
    mkFile("index.css"),
  ], true),
  mkFolder("public", [], false),
  mkFile("package.json"),
  mkFile("README.md"),
];

// ── Extension → color map ─────────────────────────────────────
const EXT_COLOR = {
  tsx: "#61DAFB", ts: "#3178C6", js: "#F7DF1E", jsx: "#61DAFB",
  css: "#264DE4", scss: "#CC6699", html: "#E34C26", json: "#FFA500",
  md: "#FFFFFF",  py: "#3572A5",  txt: "#9DA0A8", svg: "#FFB13B",
  png: "#A78BFA", jpg: "#A78BFA", gif: "#A78BFA", sh: "#4EC994",
  env: "#EF4444", gitignore: "#F97316", lock: "#71717A",
};
const extColor = (name) => {
  const ext = name.includes(".") ? name.split(".").pop().toLowerCase() : "";
  return EXT_COLOR[ext] || "#9DA0A8";
};

// ── Immutable tree helpers ────────────────────────────────────
const mapTree = (nodes, fn) =>
  nodes.map((n) => fn(n.children ? { ...n, children: mapTree(n.children, fn) } : n));

const filterTree = (nodes, predicate) =>
  nodes.filter(predicate).map((n) =>
    n.children ? { ...n, children: filterTree(n.children, predicate) } : n
  );

const insertInto = (nodes, parentId, newNode) =>
  nodes.map((n) => {
    if (n.id === parentId)
      return { ...n, isOpen: true, children: [...(n.children || []), newNode] };
    if (n.children) return { ...n, children: insertInto(n.children, parentId, newNode) };
    return n;
  });

// ── Styles ────────────────────────────────────────────────────
const S = {
  shell: {
    minHeight: "100vh",
    background: "#13141A",
    display: "flex",
    justifyContent: "center",
    alignItems: "flex-start",
    padding: "40px 20px",
    fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
  },
  window: {
    width: 520,
    background: "#1E2028",
    border: "1px solid #2E3040",
    borderRadius: 10,
    overflow: "hidden",
    boxShadow: "0 32px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.04)",
  },
  titleBar: {
    background: "#16171E",
    padding: "10px 16px",
    display: "flex",
    alignItems: "center",
    gap: 8,
    borderBottom: "1px solid #2E3040",
  },
  trafficLight: (bg) => ({
    width: 12, height: 12, borderRadius: "50%", background: bg,
    boxShadow: `0 0 0 0.5px rgba(0,0,0,0.3)`,
  }),
  titleText: {
    flex: 1, textAlign: "center", color: "#6B7280", fontSize: 12, letterSpacing: "0.05em",
  },
  toolbar: {
    padding: "10px 14px",
    borderBottom: "1px solid #2E3040",
    display: "flex",
    gap: 8,
    background: "#1A1B23",
  },
  topBtn: (hovered) => ({
    background: hovered ? "#2E3FBE" : "#253097",
    border: "none",
    color: "#E0E4FF",
    fontSize: 12,
    fontWeight: 600,
    padding: "5px 13px",
    borderRadius: 5,
    cursor: "pointer",
    fontFamily: "inherit",
    letterSpacing: "0.02em",
    transition: "background 0.15s",
    display: "flex", alignItems: "center", gap: 5,
  }),
  topFolderBtn: (hovered) => ({
    background: hovered ? "#1A5A2E" : "#14432A",
    border: "none",
    color: "#86EFAC",
    fontSize: 12,
    fontWeight: 600,
    padding: "5px 13px",
    borderRadius: 5,
    cursor: "pointer",
    fontFamily: "inherit",
    letterSpacing: "0.02em",
    transition: "background 0.15s",
    display: "flex", alignItems: "center", gap: 5,
  }),
  treeArea: { padding: "6px 0", minHeight: 240 },
  row: (hovered) => ({
    display: "flex",
    alignItems: "center",
    height: 24,
    paddingRight: 8,
    cursor: "pointer",
    background: hovered ? "rgba(255,255,255,0.055)" : "transparent",
    position: "relative",
    transition: "background 0.08s",
  }),
  arrow: { width: 16, textAlign: "center", fontSize: 9, color: "#6B7280", flexShrink: 0 },
  fileIcon: (color) => ({
    width: 14, height: 14, borderRadius: 2, background: color,
    opacity: 0.85, flexShrink: 0, marginRight: 6,
    display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: 7, color: "#000", fontWeight: 800,
  }),
  folderIcon: (open) => ({
    fontSize: 13, marginRight: 6, flexShrink: 0,
    filter: open ? "brightness(1.1)" : "brightness(0.85)",
  }),
  nodeName: {
    fontSize: 13, color: "#CDD2E0", flex: 1,
    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
    letterSpacing: "0.01em",
  },
  actions: {
    display: "flex", gap: 6, marginLeft: "auto", paddingLeft: 8, flexShrink: 0,
  },
  actionBtn: (color) => ({
    background: "none", border: "none",
    color: color || "#6B7280", fontSize: 11,
    cursor: "pointer", padding: "0 3px",
    fontFamily: "inherit", letterSpacing: "0.02em",
    transition: "color 0.1s",
    flexShrink: 0,
  }),
  inlineInput: {
    background: "#252732",
    border: "1px solid #3B4FBF",
    color: "#E0E4FF",
    fontSize: 13,
    padding: "1px 6px",
    outline: "none",
    fontFamily: "inherit",
    width: 170,
    borderRadius: 3,
    boxShadow: "0 0 0 2px rgba(59,79,191,0.25)",
  },
  emptyHint: {
    color: "#3D4159",
    fontSize: 12,
    textAlign: "center",
    padding: "30px 20px",
    letterSpacing: "0.04em",
  },
};

// ── File icon letters ─────────────────────────────────────────
const EXT_LETTER = {
  ts: "TS", tsx: "TX", js: "JS", jsx: "JX", css: "CS",
  html: "HT", json: "{}",  md: "MD", py: "PY", svg: "SV",
};
const fileIconLabel = (name) => {
  const ext = name.includes(".") ? name.split(".").pop().toLowerCase() : "";
  return EXT_LETTER[ext] || ext.slice(0, 2).toUpperCase() || "  ";
};

// ── Main component ────────────────────────────────────────────
export default function FileExplorer() {
  const [tree, setTree] = useState(INITIAL_TREE);
  const [hoveredId, setHoveredId] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
  const [renameVal, setRenameVal] = useState("");
  const [creating, setCreating] = useState(null); // { parentId: string|null, type }
  const [newName, setNewName] = useState("");
  const [topFileHov, setTopFileHov] = useState(false);
  const [topFolderHov, setTopFolderHov] = useState(false);

  const inputRef = useRef(null);
  const renameRef = useRef(null);

  useEffect(() => { if (creating) inputRef.current?.focus(); }, [creating]);
  useEffect(() => { if (renamingId) renameRef.current?.select(); }, [renamingId]);

  // ── Mutations ─────────────────────────────────────────────
  const toggleFolder = useCallback((id) => {
    setTree((t) => mapTree(t, (n) => (n.id === id ? { ...n, isOpen: !n.isOpen } : n)));
  }, []);

  const commitCreate = useCallback(() => {
    const name = newName.trim();
    if (!name) { setCreating(null); setNewName(""); return; }
    const node = {
      id: uid(), name, type: creating.type,
      ...(creating.type === "folder" ? { isOpen: true, children: [] } : {}),
    };
    setTree((t) =>
      creating.parentId === null
        ? [...t, node]
        : insertInto(t, creating.parentId, node)
    );
    setCreating(null);
    setNewName("");
  }, [creating, newName]);

  const commitRename = useCallback(() => {
    const name = renameVal.trim();
    if (name) setTree((t) => mapTree(t, (n) => (n.id === renamingId ? { ...n, name } : n)));
    setRenamingId(null);
  }, [renamingId, renameVal]);

  const deleteNode = useCallback((id) => {
    setTree((t) => filterTree(t, (n) => n.id !== id));
  }, []);

  const startRename = useCallback((node) => {
    setRenamingId(node.id);
    setRenameVal(node.name);
  }, []);

  // ── Inline create input ───────────────────────────────────
  const InlineInput = ({ indent }) => (
    <div style={{ ...S.row(false), paddingLeft: indent }}>
      <span style={S.arrow} />
      <span style={creating?.type === "folder" ? S.folderIcon(false) : {}}>
        {creating?.type === "folder" ? "📁" : (
          <span style={S.fileIcon("#9DA0A8")}>{" "}</span>
        )}
      </span>
      <input
        ref={inputRef}
        value={newName}
        onChange={(e) => setNewName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commitCreate();
          if (e.key === "Escape") { setCreating(null); setNewName(""); }
        }}
        onBlur={commitCreate}
        style={S.inlineInput}
        placeholder={creating?.type === "folder" ? "folder name" : "file name"}
      />
    </div>
  );

  // ── Tree renderer ─────────────────────────────────────────
  const renderTree = (nodes, depth = 0) => {
    const indent = depth * 16 + 8;
    return nodes.map((node) => {
      const isHovered = hoveredId === node.id;
      const isRenaming = renamingId === node.id;

      return (
        <div key={node.id}>
          <div
            style={{ ...S.row(isHovered), paddingLeft: indent }}
            onMouseEnter={() => setHoveredId(node.id)}
            onMouseLeave={() => setHoveredId(null)}
          >
            {/* Expand arrow */}
            {node.type === "folder" ? (
              <span style={S.arrow} onClick={() => toggleFolder(node.id)}>
                {node.isOpen ? "▾" : "▸"}
              </span>
            ) : (
              <span style={S.arrow} />
            )}

            {/* Icon */}
            {node.type === "folder" ? (
              <span style={S.folderIcon(node.isOpen)} onClick={() => toggleFolder(node.id)}>
                {node.isOpen ? "📂" : "📁"}
              </span>
            ) : (
              <span style={S.fileIcon(extColor(node.name))}>
                {fileIconLabel(node.name)}
              </span>
            )}

            {/* Name / rename input */}
            {isRenaming ? (
              <input
                ref={renameRef}
                value={renameVal}
                onChange={(e) => setRenameVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitRename();
                  if (e.key === "Escape") setRenamingId(null);
                }}
                onBlur={commitRename}
                style={{ ...S.inlineInput, width: 160 }}
              />
            ) : (
              <span
                style={S.nodeName}
                onDoubleClick={() => startRename(node)}
                onClick={node.type === "folder" ? () => toggleFolder(node.id) : undefined}
              >
                {node.name}
              </span>
            )}

            {/* Hover actions */}
            {isHovered && !isRenaming && (
              <div style={S.actions}>
                {node.type === "folder" && (
                  <>
                    <button
                      style={S.actionBtn("#7B93FF")}
                      onClick={(e) => { e.stopPropagation(); setCreating({ parentId: node.id, type: "file" }); setNewName(""); }}
                    >+ file</button>
                    <button
                      style={S.actionBtn("#4ADE80")}
                      onClick={(e) => { e.stopPropagation(); setCreating({ parentId: node.id, type: "folder" }); setNewName(""); }}
                    >+ folder</button>
                  </>
                )}
                <button style={S.actionBtn("#9DA0A8")} onClick={(e) => { e.stopPropagation(); startRename(node); }}>
                  rename
                </button>
                <button style={S.actionBtn("#F87171")} onClick={(e) => { e.stopPropagation(); deleteNode(node.id); }}>
                  delete
                </button>
              </div>
            )}
          </div>

          {/* Children + inline input inside open folder */}
          {node.type === "folder" && node.isOpen && (
            <>
              {renderTree(node.children || [], depth + 1)}
              {creating?.parentId === node.id && <InlineInput indent={indent + 16 + 8} />}
            </>
          )}
        </div>
      );
    });
  };

  return (
    <div style={S.shell}>
      <div style={S.window}>
        {/* Title bar */}
        <div style={S.titleBar}>
          <div style={{ display: "flex", gap: 6 }}>
            <div style={S.trafficLight("#FF5F57")} />
            <div style={S.trafficLight("#FEBC2E")} />
            <div style={S.trafficLight("#28C840")} />
          </div>
          <span style={S.titleText}>FILE EXPLORER</span>
        </div>

        {/* Toolbar */}
        <div style={S.toolbar}>
          <button
            style={S.topBtn(topFileHov)}
            onMouseEnter={() => setTopFileHov(true)}
            onMouseLeave={() => setTopFileHov(false)}
            onClick={() => { setCreating({ parentId: null, type: "file" }); setNewName(""); }}
          >
            <span>＋</span> New File
          </button>
          <button
            style={S.topFolderBtn(topFolderHov)}
            onMouseEnter={() => setTopFolderHov(true)}
            onMouseLeave={() => setTopFolderHov(false)}
            onClick={() => { setCreating({ parentId: null, type: "folder" }); setNewName(""); }}
          >
            <span>＋</span> New Folder
          </button>
        </div>

        {/* Tree */}
        <div style={S.treeArea}>
          {tree.length === 0 && !creating && (
            <div style={S.emptyHint}>— empty workspace —</div>
          )}
          {renderTree(tree)}
          {creating?.parentId === null && <InlineInput indent={8} />}
        </div>
      </div>
    </div>
  );
}
