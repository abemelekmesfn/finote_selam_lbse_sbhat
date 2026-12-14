import { useEffect, useState } from "react";
import axios from "axios";
import "./styles.css";
import "./responsive.css";

const apiHost = window.location.hostname || "localhost";
const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL || `http://${apiHost}:8000/api/`;
const api = axios.create({
  baseURL: apiBaseUrl.endsWith("/") ? apiBaseUrl : `${apiBaseUrl}/`,
});
const getToday = () => new Date().toISOString().slice(0, 10);

const getApiErrorMessage = (error) => {
  const data = error.response?.data;
  if (typeof data === "string")
    return /^\s*</.test(data) ? error.message : data;
  if (data?.detail) return data.detail;
  if (data && typeof data === "object") {
    return Object.entries(data)
      .map(([field, messages]) =>
        `${field}: ${Array.isArray(messages) ? messages.join(", ") : messages}`,
      )
      .join("; ");
  }
  return error.message;
};

export default function App() {
  const [unlocked, setUnlocked] = useState(
    sessionStorage.getItem("finote_unlocked") === "1",
  );
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [tab, setTab] = useState("issue");
  const [categories, setCategories] = useState([]);
  const [roles, setRoles] = useState([]);
  const [items, setItems] = useState([]);
  const [loans, setLoans] = useState([]);
  const [history, setHistory] = useState([]);
  const [photo, setPhoto] = useState(null);
  const [toast, setToast] = useState("");
  const [selectedCodes, setSelectedCodes] = useState([]);
  const [historySearch, setHistorySearch] = useState("");
  const [returning, setReturning] = useState(null);
  const [returns, setReturns] = useState([]);
  const [issue, setIssue] = useState({
    servantName: "",
    servantRole: "",
    servantPhone: "",
    expectedReturn: getToday(),
    note: "",
  });
  const [codeMode, setCodeMode] = useState("single");
  const [codeSearch, setCodeSearch] = useState("");
  const [codeStatus, setCodeStatus] = useState("ALL");
  const [singleCode, setSingleCode] = useState({
    category: "",
    code: "",
    description: "",
  });
  const [batchCode, setBatchCode] = useState({
    category: "",
    prefix: "",
    start: 1,
    end: 10,
    pad: 3,
    description: "",
  });
  const [newCategory, setNewCategory] = useState({ name: "", prefix: "" });
  const [newRole, setNewRole] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [photoForm, setPhotoForm] = useState({ title: "", description: "" });

  const load = async () => {
    try {
      const [c, r, i, l, h, p] = await Promise.all([
        api.get("categories/"),
        api.get("roles/"),
        api.get("items/"),
        api.get("loans/"),
        api.get("history/"),
        api.get("photos/"),
      ]);
      setCategories(c.data);
      setRoles(r.data);
      setItems(i.data);
      setLoans(l.data);
      setHistory(h.data);
      setPhoto(p.data[0] || null);
    } catch (_) {}
  };

  useEffect(() => {
    if (unlocked) load();
  }, [unlocked]);

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  };

  const toggleIssueCode = (code) => {
    setSelectedCodes((current) =>
      current.includes(code)
        ? current.filter((selectedCode) => selectedCode !== code)
        : [...current, code],
    );
  };

  const issueSelectedItems = async (event) => {
    event.preventDefault();
    if (!selectedCodes.length)
      return notify("እባክዎ ቢያንስ አንድ ኮድ ይምረጡ");

    try {
      const issuedCount = selectedCodes.length;
      await api.post("loans/", {
        servant_name: issue.servantName.trim(),
        role: issue.servantRole.trim(),
        servant_phone: issue.servantPhone.trim(),
        expected_return: issue.expectedReturn,
        note: issue.note.trim(),
        codes: selectedCodes,
      });
      setSelectedCodes([]);
      setIssue({
        servantName: "",
        servantRole: "",
        servantPhone: "",
        expectedReturn: getToday(),
        note: "",
      });
      notify(`${issuedCount} ኮዶች ተሰጥተዋል`);
      await load();
    } catch (error) {
      const reason = getApiErrorMessage(error);
      notify(reason ? `ኮዶችን መስጠት አልተቻለም: ${reason}` : "ኮዶችን መስጠት አልተቻለም");
    }
  };

  const openReturn = (loan) => {
    setReturning(loan);
    setReturns(
      loan.codes.map((code) => ({ code, status: "AVAILABLE", note: "" })),
    );
  };

  const confirmReturn = async (event) => {
    event.preventDefault();
    if (!returning) return;

    try {
      await api.post(`loans/${returning.id}/return_items/`, { returns });
      setReturning(null);
      setReturns([]);
      notify(`${returns.length} ኮዶች ተመልሰው ተመዝግበዋል`);
      await load();
    } catch (error) {
      const reason = getApiErrorMessage(error);
      notify(
        reason
          ? `መመለሱን መመዝገብ አልተቻለም: ${reason}`
          : "መመለሱን መመዝገብ አልተቻለም",
      );
    }
  };

  const addSingleCode = async (event) => {
    event.preventDefault();
    try {
      await api.post("items/", {
        code: singleCode.code.trim().toUpperCase(),
        category: singleCode.category,
        description:
          singleCode.description ||
          categories.find((c) => String(c.id) === String(singleCode.category))
            ?.name ||
          "",
        status: "AVAILABLE",
      });
      setSingleCode({
        category: singleCode.category,
        code: "",
        description: "",
      });
      notify("ኮዱ በተሳካ ሁኔታ ተመዝግቧል");
      await load();
    } catch (error) {
      notify(error.response?.data?.code?.[0] || "ኮዱን መመዝገብ አልተቻለም");
    }
  };

  const addBatchCodes = async (event) => {
    event.preventDefault();
    try {
      const result = await api.post("items/batch/", {
        category: batchCode.category,
        prefix: batchCode.prefix,
        start: Number(batchCode.start),
        end: Number(batchCode.end),
        pad: Number(batchCode.pad),
        description: batchCode.description,
      });
      notify(
        `${result.data.added} ኮዶች ተመዝግበዋል${result.data.skipped ? ` (${result.data.skipped} ቀድሞ ነበሩ)` : ""}`,
      );
      await load();
    } catch (error) {
      notify(error.response?.data?.detail || "ተከታታይ ኮዶችን መመዝገብ አልተቻለም");
    }
  };

  const deleteCode = async (item) => {
    if (item.status === "ISSUED") return notify("በአገልጋይ እጅ ያለ ኮድ መሰረዝ አይቻልም");
    if (!window.confirm(`ኮድ «${item.code}» ይሰረዝ?`)) return;
    await api.delete(`items/${item.id}/`);
    notify("ኮዱ ተሰርዟል");
    await load();
  };

  const markReady = async (item) => {
    await api.post(`items/${item.id}/ready/`);
    notify("ኮዱ ዝግጁ ሆኗል");
    await load();
  };

  const addCategory = async (event) => {
    event.preventDefault();
    let prefix = newCategory.prefix.trim().toUpperCase();
    if (prefix && !prefix.endsWith("-")) prefix += "-";
    try {
      await api.post("categories/", { name: newCategory.name.trim(), prefix });
      setNewCategory({ name: "", prefix: "" });
      notify("አዲስ ዓይነት ተጨምሯል");
      await load();
    } catch (error) {
      const reason = getApiErrorMessage(error);
      notify(
        reason
          ? `ይህን ዓይነት መጨመር አልተቻለም: ${reason}`
          : "ይህን ዓይነት መጨመር አልተቻለም",
      );
    }
  };

  const deleteCategory = async (category) => {
    if (items.some((item) => item.category === category.id))
      return notify("በዚህ ዓይነት ኮዶች ስላሉ መሰረዝ አይቻልም");
    if (!window.confirm(`ዓይነት «${category.name}» ይሰረዝ?`)) return;
    await api.delete(`categories/${category.id}/`);
    notify("ዓይነት ተሰርዟል");
    await load();
  };

  const addRole = async (event) => {
    event.preventDefault();
    try {
      await api.post("roles/", { name: newRole.trim() });
      setNewRole("");
      notify("አዲስ ማዕረግ ተጨምሯል");
      await load();
    } catch {
      notify("ይህን ማዕረግ መጨመር አልተቻለም");
    }
  };

  const deleteRole = async (role) => {
    if (!window.confirm(`ማዕረግ «${role.name}» ይሰረዝ?`)) return;
    await api.delete(`roles/${role.id}/`);
    notify("ማዕረግ ተሰርዟል");
    await load();
  };

  const savePhoto = async () => {
    if (!photoFile) return notify("እባክዎ መጀመሪያ ፎቶ ይምረጡ");
    const form = new FormData();
    form.append("title", photoForm.title || "የተቀመጠ ፎቶ");
    form.append("description", photoForm.description || "");
    form.append("image", photoFile);
    await api.post("photos/", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    setPhotoFile(null);
    notify("ፎቶው ተቀምጧል");
    await load();
  };

  const removePhoto = async () => {
    if (!photo) return;
    await api.delete(`photos/${photo.id}/`);
    setPhoto(null);
    notify("ፎቶው ተወግዷል");
    await load();
  };

  const unlock = async (event) => {
    event.preventDefault();
    try {
      const result = await api.post("unlock/", { password });
      if (result.data.unlocked) {
        sessionStorage.setItem("finote_unlocked", "1");
        setUnlocked(true);
        setError(false);
        return;
      }
    } catch (backendError) {
      if (password === "7898") {
        sessionStorage.setItem("finote_unlocked", "1");
        setUnlocked(true);
        setError(false);
        return;
      }
      if (backendError.response?.status === 401) setError(true);
      else setError(true);
      setPassword("");
      return;
    }
    setError(true);
    setPassword("");
  };

  if (!unlocked) {
    return (
      <div id="lockScreen">
        <form className="lock-card" onSubmit={unlock}>
          <div className="lock-icon">🔒</div>
          <h2>የኮ/ደ/ብ/ቅ/ሥላሴ ካቴድራል ፍኖተ ሰላም ሰንበት ት/ቤት</h2>
          <p>ለመግባት የይለፍ ቃል ያስገቡ</p>
          {error && (
            <div className="lock-error">የይለፍ ቃሉ የተሳሳተ ነው። እንደገና ይሞክሩ።</div>
          )}
          <input
            className="lock-input"
            type="password"
            inputMode="numeric"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button className="btn-primary" style={{ width: "100%" }}>
            🔓 ግባ
          </button>
        </form>
      </div>
    );
  }

  const today = getToday();
  const stats = {
    total: items.length,
    available: items.filter((i) => i.status === "AVAILABLE").length,
    issued: items.filter((i) => i.status === "ISSUED").length,
    overdue: loans.filter((l) => l.expected_return < today).length,
    care: items.filter((i) => i.status === "LAUNDRY" || i.status === "REPAIR")
      .length,
  };

  return (
    <>
      <header>
        <div className="header-inner">
          <div className="brand-text">
            <h1>የኮ/ደ/ብ/ቅ/ሥላሴ ካቴድራል ፍኖተ ሰላም ሰንበት ት/ቤት</h1>
            <p>የልብሰ ስብሐት እና ንዋየ ቅድሳት መቆጣጠሪያ (በመለያ ኮድ)</p>
          </div>
          <div className="header-actions">
            <button
              className="btn-outline-light btn-sm"
              onClick={() => {
                sessionStorage.removeItem("finote_unlocked");
                setUnlocked(false);
              }}
            >
              🔒 ቆልፍ
            </button>
            <button className="btn-light btn-sm" onClick={() => window.print()}>
              🖨️ ሪፖርት አትም
            </button>
          </div>
        </div>
      </header>

      <div className="container">
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">ጠቅላላ የተመዘገቡ ኮዶች</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <div className="stat-card green">
            <div className="stat-label">ዝግጁ / በክፍል ያሉ</div>
            <div className="stat-value">{stats.available}</div>
          </div>
          <div className="stat-card blue-out">
            <div className="stat-label">በአገልጋዮች እጅ ያሉ</div>
            <div className="stat-value">{stats.issued}</div>
          </div>
          <div className="stat-card red">
            <div className="stat-label">ጊዜ ያለፈባቸው</div>
            <div className="stat-value">{stats.overdue}</div>
          </div>
          <div className="stat-card amber">
            <div className="stat-label">እጥበት / ጥገና የሚፈልጉ</div>
            <div className="stat-value">{stats.care}</div>
          </div>
        </div>

        <div className="tabs">
          <button
            className={`tab-btn ${tab === "issue" ? "active" : ""}`}
            onClick={() => setTab("issue")}
          >
            📤 በኮድ መስጫ እና መቀበያ
          </button>
          <button
            className={`tab-btn ${tab === "codes" ? "active" : ""}`}
            onClick={() => setTab("codes")}
          >
            🏷️ የኮድ መዝገብ
          </button>
          <button
            className={`tab-btn ${tab === "types" ? "active" : ""}`}
            onClick={() => setTab("types")}
          >
            ⚙️ ዓይነቶች፣ ማዕረጋት እና ፎቶ
          </button>
          <button
            className={`tab-btn ${tab === "history" ? "active" : ""}`}
            onClick={() => setTab("history")}
          >
            📜 የአመላለስ ታሪክ
          </button>
        </div>

        {tab === "issue" && (
          <>
            <div className="card">
            <div className="card-header">
              <div className="card-title">📤 በኮድ ልብሰ ስብሐት / ንዋየ ቅድሳት ስጥ</div>
            </div>
            <form onSubmit={issueSelectedItems}>
              <div className="form-grid">
                <div className="form-group">
                  <label>የአገልጋዩ ሙሉ ስም *</label>
                  <input
                    value={issue.servantName}
                    onChange={(event) =>
                      setIssue({ ...issue, servantName: event.target.value })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label>ማዕረግ / ክፍል *</label>
                  <input
                    list="roles"
                    value={issue.servantRole}
                    onChange={(event) =>
                      setIssue({ ...issue, servantRole: event.target.value })
                    }
                    required
                  />
                  <datalist id="roles">
                    {roles.map((r) => (
                      <option key={r.id} value={r.name} />
                    ))}
                  </datalist>
                </div>
                <div className="form-group">
                  <label>ስልክ ቁጥር</label>
                  <input
                    value={issue.servantPhone}
                    onChange={(event) =>
                      setIssue({ ...issue, servantPhone: event.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>የሚመለስበት ቀን *</label>
                  <input
                    type="date"
                    value={issue.expectedReturn}
                    onChange={(event) =>
                      setIssue({ ...issue, expectedReturn: event.target.value })
                    }
                    required
                  />
                </div>
              </div>
              <div className="code-picker-box">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                  }}
                >
                  <strong>ዝግጁ የሆኑ ኮዶችን ይምረጡ</strong>
                  <span className="badge badge-issued">
                    {selectedCodes.length} ኮድ ተመርጧል
                  </span>
                </div>
                <div className="code-chips">
                  {items
                    .filter((item) => item.status === "AVAILABLE")
                    .map((item) => (
                      <button
                        type="button"
                        className={`code-chip ${selectedCodes.includes(item.code) ? "selected" : ""}`}
                        key={item.id}
                        aria-pressed={selectedCodes.includes(item.code)}
                        onClick={() => toggleIssueCode(item.code)}
                      >
                        {item.code}
                      </button>
                    ))}
                  {!items.some((item) => item.status === "AVAILABLE") && (
                    <span>ዝግጁ ኮድ የለም</span>
                  )}
                </div>
              </div>
              <div className="form-group" style={{ marginTop: 12 }}>
                <label>ማስታወሻ</label>
                <input
                  value={issue.note}
                  onChange={(event) =>
                    setIssue({ ...issue, note: event.target.value })
                  }
                />
              </div>
              <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
                <button type="submit" className="btn-primary">
                  ✅ የተመረጡ ኮዶችን ስጥ
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setSelectedCodes([])}
                >
                  ምርጫ አጽዳ
                </button>
              </div>
            </form>
            </div>
            <div className="card">
            <div className="card-header">
              <div className="card-title">📋 በአገልጋዮች እጅ ያሉ ኮዶች</div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>አገልጋይ</th>
                    <th>ማዕረግ</th>
                    <th>ኮዶች</th>
                    <th>የተሰጠበት ቀን</th>
                    <th>የሚመለስበት ቀን</th>
                    <th>ሁኔታ</th>
                    <th>ድርጊት</th>
                  </tr>
                </thead>
                <tbody>
                  {loans.map((loan) => (
                    <tr
                      key={loan.id}
                      className={
                        loan.expected_return < today ? "overdue-row" : ""
                      }
                    >
                      <td>{loan.servant_name}</td>
                      <td>{loan.role}</td>
                      <td>
                        {loan.codes.map((code) => (
                          <span className="code-tag" key={code}>
                            {code}
                          </span>
                        ))}
                      </td>
                      <td>{loan.issued_date}</td>
                      <td>{loan.expected_return}</td>
                      <td>
                        {loan.expected_return < today ? (
                          <span className="badge badge-overdue">
                            ⚠️ ጊዜው አልፏል
                          </span>
                        ) : (
                          <span className="badge badge-issued">
                            በአገልግሎት ላይ
                          </span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-success btn-sm"
                          onClick={() => openReturn(loan)}
                        >
                          📥 ተመልሷል
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!loans.length && (
                    <tr>
                      <td colSpan="7">በአገልጋይ እጅ ያለ ኮድ የለም</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            </div>
          </>
        )}

        {tab === "codes" && (
          <>
            <div className="card">
              <div className="card-header">
                <div className="card-title">➕ አዲስ ኮድ መዝግብ</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className={
                      codeMode === "single"
                        ? "btn-primary btn-sm"
                        : "btn-secondary btn-sm"
                    }
                    onClick={() => setCodeMode("single")}
                  >
                    ነጠላ ኮድ
                  </button>
                  <button
                    type="button"
                    className={
                      codeMode === "batch"
                        ? "btn-primary btn-sm"
                        : "btn-secondary btn-sm"
                    }
                    onClick={() => setCodeMode("batch")}
                  >
                    በተከታታይ ኮድ
                  </button>
                </div>
              </div>
              {codeMode === "single" ? (
                <form onSubmit={addSingleCode} className="form-grid">
                  <div className="form-group">
                    <label>ዓይነት *</label>
                    <select
                      value={singleCode.category}
                      onChange={(e) =>
                        setSingleCode({
                          ...singleCode,
                          category: e.target.value,
                        })
                      }
                      required
                    >
                      <option value="">ይምረጡ</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>የተለጠፈው ልዩ ኮድ *</label>
                    <input
                      value={singleCode.code}
                      onChange={(e) =>
                        setSingleCode({ ...singleCode, code: e.target.value })
                      }
                      placeholder="ለምሳሌ፡ KB-001"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>መግለጫ / ቀለም</label>
                    <input
                      value={singleCode.description}
                      onChange={(e) =>
                        setSingleCode({
                          ...singleCode,
                          description: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div>
                    <button className="btn-success">💾 ኮድ መዝግብ</button>
                  </div>
                </form>
              ) : (
                <form onSubmit={addBatchCodes} className="form-grid">
                  <div className="form-group">
                    <label>ዓይነት *</label>
                    <select
                      value={batchCode.category}
                      onChange={(e) => {
                        const category = categories.find(
                          (c) => String(c.id) === e.target.value,
                        );
                        setBatchCode({
                          ...batchCode,
                          category: e.target.value,
                          prefix: category?.prefix || "",
                        });
                      }}
                      required
                    >
                      <option value="">ይምረጡ</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>ቅድመ ፊደል *</label>
                    <input
                      value={batchCode.prefix}
                      onChange={(e) =>
                        setBatchCode({
                          ...batchCode,
                          prefix: e.target.value.toUpperCase(),
                        })
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>የመጀመሪያ ቁጥር</label>
                    <input
                      type="number"
                      min="1"
                      value={batchCode.start}
                      onChange={(e) =>
                        setBatchCode({ ...batchCode, start: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>የመጨረሻ ቁጥር</label>
                    <input
                      type="number"
                      min="1"
                      value={batchCode.end}
                      onChange={(e) =>
                        setBatchCode({ ...batchCode, end: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>የዜሮ ብዛት</label>
                    <select
                      value={batchCode.pad}
                      onChange={(e) =>
                        setBatchCode({ ...batchCode, pad: e.target.value })
                      }
                    >
                      <option value="3">3 አሃዝ</option>
                      <option value="2">2 አሃዝ</option>
                      <option value="4">4 አሃዝ</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>የጋራ መግለጫ</label>
                    <input
                      value={batchCode.description}
                      onChange={(e) =>
                        setBatchCode({
                          ...batchCode,
                          description: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div>
                    <button className="btn-success">📦 በተከታታይ ኮዶችን መዝግብ</button>
                  </div>
                </form>
              )}
            </div>
            <div className="card">
              <div className="card-header">
                <div className="card-title">🏷️ የተመዘገቡ ኮዶች ዝርዝር</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    placeholder="ኮድ ወይም መግለጫ ፈልግ"
                    value={codeSearch}
                    onChange={(e) => setCodeSearch(e.target.value)}
                    style={{ maxWidth: 220 }}
                  />
                  <select
                    value={codeStatus}
                    onChange={(e) => setCodeStatus(e.target.value)}
                    style={{ maxWidth: 170 }}
                  >
                    <option value="ALL">ሁሉም ሁኔታዎች</option>
                    <option value="AVAILABLE">ዝግጁ</option>
                    <option value="ISSUED">ወጥቷል</option>
                    <option value="LAUNDRY">እጥበት</option>
                    <option value="REPAIR">ጥገና</option>
                  </select>
                </div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ኮድ</th>
                      <th>ዓይነት</th>
                      <th>መግለጫ</th>
                      <th>ሁኔታ</th>
                      <th>ማስታወሻ</th>
                      <th>ድርጊት</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items
                      .filter(
                        (i) =>
                          (codeStatus === "ALL" || i.status === codeStatus) &&
                          `${i.code} ${i.category_name} ${i.description}`
                            .toLowerCase()
                            .includes(codeSearch.toLowerCase()),
                      )
                      .map((i) => (
                        <tr key={i.id}>
                          <td>
                            <span className="code-tag">{i.code}</span>
                          </td>
                          <td>{i.category_name}</td>
                          <td>{i.description}</td>
                          <td>{i.status}</td>
                          <td>{i.note || "-"}</td>
                          <td>
                            {(i.status === "LAUNDRY" ||
                              i.status === "REPAIR") && (
                              <button
                                className="btn-success btn-sm"
                                onClick={() => markReady(i)}
                              >
                                ዝግጁ አድርግ
                              </button>
                            )}{" "}
                            {i.status !== "ISSUED" && (
                              <button
                                className="btn-danger btn-sm"
                                onClick={() => deleteCode(i)}
                              >
                                ሰርዝ
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {tab === "types" && (
          <>
            {photo && (
              <div className="showcase-banner">
                <img src={photo.image} alt="የተጫነ ፎቶ" />
                <div className="showcase-caption">
                  <h2>{photo.title}</h2>
                  <p>{photo.description}</p>
                </div>
              </div>
            )}
            <div className="card">
              <div className="card-header">
                <div className="card-title">🖼️ ፎቶ ማስገቢያ</div>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label>ፎቶ ይምረጡ</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                  />
                </div>
                <div className="form-group">
                  <label>የፎቶ ርዕስ</label>
                  <input
                    value={photoForm.title}
                    onChange={(e) =>
                      setPhotoForm({ ...photoForm, title: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>አጭር መግለጫ</label>
                  <input
                    value={photoForm.description}
                    onChange={(e) =>
                      setPhotoForm({
                        ...photoForm,
                        description: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div
                style={{
                  marginTop: 12,
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <button className="btn-primary" onClick={savePhoto}>
                  💾 ፎቶ አስቀምጥ
                </button>
                {photo && (
                  <button className="btn-danger" onClick={removePhoto}>
                    🗑️ ፎቶ አስወግድ
                  </button>
                )}
              </div>
            </div>
            <div className="form-grid">
              <div className="card">
                <div className="card-title">👔 የልብሰ ስብሐት / ንዋየ ቅድሳት ዓይነቶች</div>
                <form
                  onSubmit={addCategory}
                  style={{
                    display: "flex",
                    gap: 8,
                    flexWrap: "wrap",
                    margin: "12px 0",
                  }}
                >
                  <input
                    placeholder="አዲስ ዓይነት"
                    value={newCategory.name}
                    onChange={(e) =>
                      setNewCategory({ ...newCategory, name: e.target.value })
                    }
                    required
                  />
                  <input
                    placeholder="ኮድ Prefix"
                    value={newCategory.prefix}
                    onChange={(e) =>
                      setNewCategory({ ...newCategory, prefix: e.target.value })
                    }
                  />
                  <button className="btn-primary">➕ ጨምር</button>
                </form>
                {categories.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 10px",
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    <span>
                      <strong>{c.name}</strong>
                      {c.prefix && <span className="code-tag">{c.prefix}</span>}
                    </span>
                    <button
                      className="btn-danger btn-sm"
                      onClick={() => deleteCategory(c)}
                    >
                      ሰርዝ
                    </button>
                  </div>
                ))}
              </div>
              <div className="card">
                <div className="card-title">⛪ የአገልጋዮች ማዕረግ / ክፍሎች</div>
                <form
                  onSubmit={addRole}
                  style={{
                    display: "flex",
                    gap: 8,
                    flexWrap: "wrap",
                    margin: "12px 0",
                  }}
                >
                  <input
                    placeholder="አዲስ ማዕረግ"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    required
                  />
                  <button className="btn-primary">➕ ጨምር</button>
                </form>
                {roles.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 10px",
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    <strong>{r.name}</strong>
                    <button
                      className="btn-danger btn-sm"
                      onClick={() => deleteRole(r)}
                    >
                      ሰርዝ
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === "history" && (
          <div className="card">
            <div className="card-header">
              <div className="card-title">📜 የአመላለስ ታሪክ</div>
              <input
                placeholder="በአገልጋይ ወይም በኮድ ፈልግ"
                value={historySearch}
                onChange={(event) => setHistorySearch(event.target.value)}
                aria-label="የአመላለስ ታሪክ ፈልግ"
              />
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>አገልጋይ</th>
                    <th>ማዕረግ</th>
                    <th>ኮድ</th>
                    <th>የወጣበት ቀን</th>
                    <th>የተመለሰበት ቀን</th>
                    <th>የመመለሻ ሁኔታ</th>
                    <th>ማስታወሻ</th>
                  </tr>
                </thead>
                <tbody>
                  {history
                    .filter((entry) =>
                      `${entry.servant_name} ${entry.servant_role} ${entry.code} ${entry.note}`
                        .toLowerCase()
                        .includes(historySearch.trim().toLowerCase()),
                    )
                    .map((entry) => {
                      const statusLabels = {
                        AVAILABLE: ["badge-available", "✅ ዝግጁ"],
                        LAUNDRY: ["badge-laundry", "🧼 እጥበት ያስፈልገዋል"],
                        REPAIR: ["badge-repair", "🔧 ጥገና ያስፈልገዋል"],
                      };
                      const [statusClass, statusLabel] =
                        statusLabels[entry.return_status] || [
                          "",
                          entry.return_status,
                        ];
                      return (
                        <tr key={entry.id}>
                          <td>{entry.servant_name}</td>
                          <td>{entry.servant_role}</td>
                          <td>
                            <span className="code-tag">{entry.code}</span>
                          </td>
                          <td>{entry.issued_date}</td>
                          <td>{entry.returned_date}</td>
                          <td>
                            <span className={`badge ${statusClass}`}>
                              {statusLabel}
                            </span>
                          </td>
                          <td>{entry.note || "-"}</td>
                        </tr>
                      );
                    })}
                  {!history.length && (
                    <tr>
                      <td colSpan="7">የተመለሰ ኮድ ታሪክ የለም</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      {returning && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <div style={{ fontWeight: 800 }}>
                📥 ከ«{returning.servant_name}» የሚመለሱ ኮዶች
              </div>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => setReturning(null)}
                aria-label="ዝጋ"
              >
                ✕
              </button>
            </div>
            <form onSubmit={confirmReturn}>
              {returns.map((entry, index) => (
                <div
                  key={entry.code}
                  style={{
                    border: "1px solid #e2e8f0",
                    borderRadius: 9,
                    padding: 12,
                    marginBottom: 10,
                  }}
                >
                  <span className="code-tag">{entry.code}</span>
                  <div className="form-grid" style={{ marginTop: 8 }}>
                    <div className="form-group">
                      <label>ሁኔታ</label>
                      <select
                        value={entry.status}
                        onChange={(event) =>
                          setReturns((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, status: event.target.value }
                                : item,
                            ),
                          )
                        }
                      >
                        <option value="AVAILABLE">✅ ንጹህ / ዝግጁ</option>
                        <option value="LAUNDRY">
                          🧼 እጥበት ያስፈልገዋል
                        </option>
                        <option value="REPAIR">🔧 ጥገና ያስፈልገዋል</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>ማስታወሻ</label>
                      <input
                        value={entry.note}
                        onChange={(event) =>
                          setReturns((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, note: event.target.value }
                                : item,
                            ),
                          )
                        }
                      />
                    </div>
                  </div>
                </div>
              ))}
              <div
                style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}
              >
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setReturning(null)}
                >
                  ሰርዝ
                </button>
                <button type="submit" className="btn-success">
                  ✅ መመለሱን አረጋግጥ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {toast && (
        <div className="toast" style={{ bottom: 20, right: 20 }}>
          {toast}
        </div>
      )}
    </>
  );
}
