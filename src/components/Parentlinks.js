import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Topbar from "../components/Topbar";
import LinkChildModal from "../components/Linkchildmodal ";
import ConfirmRemoveLinkModal from "../components/Confirmremovelinkmodal";
import { STUDENTS } from "../data/Students";
import { LINK_META, EXTRA_STUDENTS } from "../data/Parentlinks";
import { mapAccountFromApi } from "../data/Accounts";
import { getParentAccounts } from "../api/parents.api";
import { ChevronLeftIcon, ChevronRightIcon, LinkIcon, UnlinkIcon, ShieldIcon } from "../components/Icons";

const STUDENTS_KEY = "kidoo.students.v1"; // نفس مفتاح صفحة Students (الروابط بتتشارك معاها)
const PAGE_SIZE = 8;

const initialsOf = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const studentMeta = (student) => {
  const parts = [];
  if (student.className) parts.push(student.className);
  if (student.code) parts.push(`#${student.code}`);
  return parts.join(" · ");
};

function loadStudents() {
  try {
    const raw = localStorage.getItem(STUDENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* ignore */
  }
  return STUDENTS;
}

// اسم الأدمن الحالي (من الجلسة المحفوظة) علشان "Linked by …"
function adminFirstName() {
  try {
    const id = localStorage.getItem("kidoo.session") || "acc-1";
    const accounts = JSON.parse(localStorage.getItem("kidoo.accounts.v1") || "[]");
    const name = accounts.find((a) => a.id === id)?.name;
    if (name) return name.trim().split(" ")[0];
  } catch {
    /* ignore */
  }
  return "Mona";
}

const countLabel = (n) => (n === 0 ? "No child linked" : n === 1 ? "1 child" : `${n} children`);

/**
 * صفحة ربط أولياء الأمور بالطلاب.
 * الروابط مأخوذة من حقل parents بتاع كل طالب (نفس بيانات صفحة Students)، و Remove بيشيل الرابط ويتحفظ.
 * "Link a child" بيفتح نافذة اختيار طالب وربطه بولي الأمر.
 */
export default function ParentLinks() {
  const navigate = useNavigate();
  const [students, setStudents] = useState(loadStudents);
  const [apiParents, setApiParents] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null); // { student, parent } بنأكد فك الربط
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STUDENTS_KEY, JSON.stringify(students));
    } catch {
      /* ignore */
    }
  }, [students]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;

    async function loadParents() {
      setLoading(true);
      setError("");
      try {
        const result = await getParentAccounts({
          search: debouncedSearch,
          status: "",
          page,
          pageSize: PAGE_SIZE,
        });

        if (!active) return;
        const items = (result.items || []).map(mapAccountFromApi).filter(Boolean);
        setApiParents(items);
        setTotal(result.total || items.length);

        if (items.length === 0 && page > 1) {
          setPage((current) => Math.max(1, current - 1));
          return;
        }

        setSelectedId((current) =>
          items.some((parent) => String(parent.id) === String(current))
            ? current
            : items[0]?.id ?? null
        );
      } catch (requestError) {
        if (!active) return;
        setError(requestError.message || "Failed to load parents.");
        setApiParents([]);
        setTotal(0);
        setSelectedId(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadParents();
    return () => {
      active = false;
    };
  }, [debouncedSearch, page]);

  const childrenOf = (parent) => students.filter((s) => (s.parents || []).includes(parent.name));

  const parents = useMemo(
    () => apiParents.map((parent) => {
      const apiChildren = (parent.children || []).map((child) => ({
        id: child.id,
        name: child.fullName || child.name || "",
        code: child.code || child.studentCode || "",
        className: child.className || child.class?.name || "",
        description: child.description || child.relationship || "",
        avatar: child.avatar || "blue",
      }));
      const localChildren = childrenOf(parent).filter(
        (child) => !apiChildren.some((apiChild) => String(apiChild.id) === String(child.id))
      );
      return { ...parent, children: [...apiChildren, ...localChildren] };
    }),
    [apiParents, students] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const unlinked = parents.filter((p) => p.children.length === 0).length;
  const selected = parents.find((p) => p.id === selectedId) || parents[0] || {
    id: null,
    name: "",
    username: "",
    email: "",
    status: "",
    avatar: "blue",
    children: [],
  };
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageNumbers = (() => {
    const start = Math.max(1, Math.min(page - 2, totalPages - 4));
    const end = Math.min(totalPages, start + 4);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  })();

  // أول فتح للنافذة بيظهر بالحالة التجريبية اللي في التصميم (لحد أول ربط حقيقي)
  const demo = !students.some((s) => s.linkMeta);

  // الطلاب المتاحين للربط: الموجودين + الإضافيين اللي مش في قايمة Students لسه
  const pool = useMemo(
    () => [...students, ...EXTRA_STUDENTS.filter((e) => !students.some((s) => s.id === e.id))],
    [students]
  );

  const linkChild = (student, parent) => {
    const now = new Date();
    const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][now.getMonth()];
    const meta = `Linked by ${adminFirstName()} · ${now.getDate()} ${month}`;

    setStudents((list) => {
      const base = list.some((s) => s.id === student.id) ? list : [...list, student];
      return base.map((s) =>
        s.id === student.id
          ? {
              ...s,
              parents: [...(s.parents || []).filter((n) => n !== parent.name), parent.name],
              linkMeta: { ...(s.linkMeta || {}), [parent.name]: meta },
            }
          : s
      );
    });
    setLinkOpen(false);
  };

  const removeLink = (student, parent) =>
    setStudents((list) =>
      list.map((s) =>
        s.id === student.id ? { ...s, parents: (s.parents || []).filter((n) => n !== parent.name) } : s
      )
    );

  return (
    <>
      <Topbar
        title="Parent links"
        subtitle="Connect parent accounts to students."
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search parent name, username, email..."
        actions={false}
      />

      <div className="content">
        <div className="pl-layout">
          {/* ===== Parents list ===== */}
          <aside className="panel pl-list" aria-label="Parents">
            <header className="pl-list__head">
              <h2>Parents</h2>
              <span className="pill pl-badge">{unlinked} unlinked</span>
            </header>

            <ul>
              {loading && (
                <li className="pl-empty">Loading parents...</li>
              )}
              {error && (
                <li className="pl-empty pl-empty--error" role="alert">
                  {error}
                </li>
              )}
              {!loading && !error && parents.length === 0 && (
                <li className="pl-empty">No parent accounts found.</li>
              )}
              {parents.map((p) => {
                const active = p.id === selected?.id;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      className={`pl-item${active ? " pl-item--active" : ""}`}
                      aria-current={active ? "true" : undefined}
                      onClick={() => setSelectedId(p.id)}
                    >
                      <span className={`avatar avatar--${p.avatar} pl-avatar`}>{p.initials || initialsOf(p.name)}</span>
                      <span className="pl-item__text">
                        <strong>{p.name}</strong>
                        <span className={p.children.length === 0 ? "is-none" : ""}>
                          {countLabel(p.children.length)}
                        </span>
                      </span>
                      {active && <ChevronRightIcon size={13} className="pl-item__chev" />}
                    </button>
                  </li>
                );
              })}
            </ul>

            {total >= 0 && (
              <div className="pl-pager" aria-label="Parent pagination">
                <button
                  type="button"
                  className="pager__btn"
                  aria-label="Previous page"
                  disabled={loading || page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  <ChevronLeftIcon size={14} />
                </button>
                {pageNumbers.map((pageNumber) => (
                  <button
                    key={pageNumber}
                    type="button"
                    className={`pager__btn${page === pageNumber ? " pager__btn--active" : ""}`}
                    aria-current={page === pageNumber ? "page" : undefined}
                    disabled={loading}
                    onClick={() => setPage(pageNumber)}
                  >
                    {pageNumber}
                  </button>
                ))}
                <button
                  type="button"
                  className="pager__btn"
                  aria-label="Next page"
                  disabled={loading || page >= totalPages}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                >
                  <ChevronRightIcon size={14} />
                </button>
              </div>
            )}
          </aside>

          {/* ===== Selected parent ===== */}
          <section className="panel pl-detail" aria-label={`${selected.name} details`}>
            <header className="pl-detail__head">
              <span className={`avatar avatar--${selected.avatar} pl-detail__avatar`}>
                {selected.initials || initialsOf(selected.name)}
              </span>

              <div className="pl-detail__who">
                <h2>{selected.name}</h2>
                <p>
                  @{selected.username} · {selected.email} · Parent
                </p>
              </div>

              <span className={`tag tag--${selected.status === "Active" ? "green" : "blue"}`}>
                {selected.status}
              </span>
            </header>

            <div className="pl-detail__body">
              <div className="pl-detail__bar">
                <h3>Linked children</h3>
                <button
                  type="button"
                  className="pl-link-btn"
                  disabled={!selected.id}
                  onClick={() => setLinkOpen(true)}
                >
                  <LinkIcon size={12} />
                  Link a child
                </button>
              </div>

              <ul className="pl-children">
                {selected.children.map((s) => (
                  <li className="pl-child" key={s.id}>
                    <button
                      type="button"
                      className="pl-child__link"
                      onClick={() => navigate(`/students/${s.id}`)}
                      aria-label={`Open ${s.name} student page`}
                    >
                      
                      <span className={`avatar avatar--${s.avatar} pl-child__avatar`}>{initialsOf(s.name)}</span>
                      <span className="pl-child__who">
                        <strong>{s.name}</strong>
                        <span>{studentMeta(s) || s.description || s.relationship || "Linked at enrolment"}</span>
                      </span>
                      
                    </button>

                    <span className="pl-child__meta">
                      {s.linkMeta?.[selected.name] || LINK_META[`${s.id}|${selected.name}`] || "Linked at enrolment"}
                    </span>

                    <button type="button" className="pl-remove" onClick={() => setRemoveTarget({ student: s, parent: selected })}>
                      <UnlinkIcon size={12} />
                      Remove
                    </button>
                  </li>
                ))}

                {selected.children.length === 0 && (
                  <li className="pl-empty">
                    No child linked yet. Use “Link a child” to connect one.
                  </li>
                )}
              </ul>

              <p className="note-info pl-note">
                <ShieldIcon size={13} />
                <span>
                  Links control who can see a child’s data. A parent sees only linked children (FR-24).
                  A child can have several parents (FR-22).
                </span>
              </p>
            </div>
          </section>
        </div>
      </div>

      {/* ===== Remove link (تأكيد) ===== */}
      {removeTarget && (
        <ConfirmRemoveLinkModal
          parent={removeTarget.parent}
          student={removeTarget.student}
          onCancel={() => setRemoveTarget(null)}
          onConfirm={() => {
            removeLink(removeTarget.student, removeTarget.parent);
            setRemoveTarget(null);
          }}
        />
      )}

      {/* ===== Link a child ===== */}
      {linkOpen && (
        <LinkChildModal
          parent={selected}
          students={pool}
          demo={demo}
          onClose={() => setLinkOpen(false)}
          onSubmit={(student) => linkChild(student, selected)}
        />
      )}
    </>
  );
}