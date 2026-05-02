/* ====================================================
   script.js — Smart Notes Pro
   المنطق الكامل للتطبيق
==================================================== */

/* ====================================================
   الحالة العامة والبيانات المحفوظة
==================================================== */
const apiKey = "AIzaSyCI0QFrV5xHCop8T6_b9eJmqui4jsP9W3M"; /* مفتاح Gemini API — أضفه هنا لتفعيل المساعد الذكي */

/* تحميل الملاحظات والمحذوفات من التخزين المحلي */
let notes          = JSON.parse(localStorage.getItem("notes_pro"))   || [];
let trash          = JSON.parse(localStorage.getItem("notes_trash")) || [];
let currentTab     = "all";   /* التبويب النشط حالياً */
let editId         = null;    /* معرّف الملاحظة قيد التعديل */
let actionTargetId = null;    /* معرّف الملاحظة المستهدفة بالحذف */
let actionType     = "";      /* نوع الإجراء المعلق */

/* قائمة ألوان الخلفية المتاحة للملاحظات */
const noteColors = [
    "transparent", /* اللون الافتراضي (بدون لون) */
    "#fee2e2",     /* أحمر فاتح */
    "#fef3c7",     /* أصفر فاتح */
    "#d1fae5",     /* أخضر فاتح */
    "#dcfce7",     /* زمردي فاتح */
    "#dbeafe",     /* أزرق فاتح */
    "#f3e8ff",     /* بنفسجي فاتح */
    "#fae8ff"      /* وردي فاتح */
];

/* ====================================================
   مراجع عناصر واجهة المستخدم
==================================================== */
const titleInput     = document.getElementById("title");
const contentInput   = document.getElementById("content");
const categoryInput  = document.getElementById("category");
const addBtn         = document.getElementById("addNote");
const notesContainer = document.getElementById("notesContainer");
const searchInput    = document.getElementById("search");
const filterCategory = document.getElementById("filterCategory");
const sortNotes      = document.getElementById("sortNotes");
const themeToggle    = document.getElementById("themeToggle");
const toast          = document.getElementById("toast");
const aiMessages     = document.getElementById("aiMessages");
const aiInput        = document.getElementById("aiInput");

/* تفعيل مكتبة أيقونات Lucide */
lucide.createIcons();

/* ====================================================
   دوال مساعدة عامة
==================================================== */

/* عرض رسالة تنبيه عائمة لمدة 3 ثوانٍ */
function showToast(message) {
    document.getElementById("toastMsg").textContent = message;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 3000);
}

/* ====================================================
   حفظ البيانات وتحديث الإحصائيات
==================================================== */

/* حفظ الملاحظات والمحذوفات في التخزين المحلي */
function saveNotes() {
    localStorage.setItem("notes_pro",   JSON.stringify(notes));
    localStorage.setItem("notes_trash", JSON.stringify(trash));
    updateStats();
}

/* تحديث الأرقام في صناديق الإحصائيات */
function updateStats() {
    document.getElementById("stat-total").textContent = notes.length;
    document.getElementById("stat-fav").textContent   = notes.filter(n => n.favorite).length;
    document.getElementById("stat-trash").textContent = trash.length;
}

/* ====================================================
   إدارة التبويبات
==================================================== */

/* التنقل بين تبويبات: الكل، المفضلة، المحذوفات */
function setTab(tab) {
    currentTab = tab;

    /* إزالة الحالة النشطة من جميع التبويبات */
    document.querySelectorAll(".stat-box").forEach(b => b.classList.remove("active"));
    document.getElementById(`tab-${tab}`).classList.add("active");

    /* إخفاء نموذج الإضافة عند تبويب المحذوفات */
    document.getElementById("noteForm").style.display = (tab === "trash") ? "none" : "flex";

    renderNotes();
}

/* ====================================================
   عرض الملاحظات
==================================================== */

/* الدالة الرئيسية لعرض الملاحظات بناءً على الفلاتر الحالية */
function renderNotes() {
    /* اختيار مصدر البيانات حسب التبويب */
    let list = currentTab === "trash" ? [...trash] : [...notes];

    /* تصفية المفضلة فقط */
    if (currentTab === "fav") list = list.filter(n => n.favorite);

    const searchTerm = searchInput.value.toLowerCase();
    const cat        = filterCategory.value;
    const sort       = sortNotes.value;

    /* تصفية البحث النصي في العنوان والمحتوى */
    list = list.filter(n =>
        n.title.toLowerCase().includes(searchTerm) ||
        n.content.toLowerCase().includes(searchTerm)
    );

    /* تصفية الفئة المختارة */
    if (cat !== "all") list = list.filter(n => n.category === cat);

    /* ترتيب الملاحظات حسب الخيار المحدد */
    if (sort === "newest")      list.sort((a, b) => b.id - a.id);
    else if (sort === "oldest") list.sort((a, b) => a.id - b.id);
    else                        list.sort((a, b) => a.title.localeCompare(b.title));

    /* جعل الملاحظات المثبتة تظهر دائماً في الأعلى */
    if (currentTab !== "trash") list.sort((a, b) => b.pinned - a.pinned);

    /* عرض رسالة الفراغ عند عدم وجود ملاحظات */
    notesContainer.innerHTML = list.length ? "" : `
        <div style="grid-column:1/-1; text-align:center; padding:60px; color:var(--secondary);">
            <i data-lucide="inbox" style="width:60px; height:60px; margin-bottom:15px; opacity:0.3;"></i>
            <p style="font-size:1.1rem;">
                ${currentTab === "trash" ? "سلة المحذوفات فارغة حالياً" : "لا توجد ملاحظات هنا بعد"}
            </p>
        </div>
    `;

    const isDark = document.body.classList.contains("dark");

    /* بناء بطاقة لكل ملاحظة */
    list.forEach(note => {
        /* تحديد صنف شارة التصنيف */
        const badgeClass =
            currentTab === "trash"    ? "badge-trash"    :
            note.category === "دراسة" ? "badge-study"    :
            note.category === "عمل"   ? "badge-work"     :
                                        "badge-personal";

        /* ====================================================
           إصلاح لون الخط: عند تطبيق لون مخصص على البطاقة
           نضيف الصنف "note-colored" لإجبار CSS على
           استخدام نص داكن يُقرأ بوضوح على الخلفية الفاتحة
        ==================================================== */
        const hasCustomColor = note.color && note.color !== "transparent";

        /* حساب تنسيق الخلفية الملوّنة حسب الوضع الحالي */
        let cardStyle = "";
        if (hasCustomColor) {
            cardStyle = isDark
                /* الوضع المظلم: طبقة داكنة شفافة فوق اللون لتحسين التباين */
                ? `background: linear-gradient(rgba(30,41,59,0.3), rgba(30,41,59,0.3)), ${note.color};`
                /* الوضع الفاتح: اللون المختار مباشرة */
                : `background: ${note.color};`;
        }

        /* بناء أزرار تحكم البطاقة حسب التبويب */
        let actionsHtml = "";
        if (currentTab === "trash") {
            /* أزرار سلة المحذوفات: استعادة أو حذف نهائي */
            actionsHtml = `
                <button class="icon-btn success" onclick="restoreNote(${note.id})" title="استعادة">
                    <i data-lucide="rotate-ccw" style="width:18px;"></i>
                </button>
                <button class="icon-btn danger" onclick="askPermanentDelete(${note.id})" title="حذف نهائي">
                    <i data-lucide="trash-2" style="width:18px;"></i>
                </button>
            `;
        } else {
            /* أزرار الملاحظة العادية: تعديل، نسخ، لون، تثبيت، تفضيل، حذف */
            actionsHtml = `
                <button class="icon-btn" onclick="editNote(${note.id})" title="تعديل">
                    <i data-lucide="edit-3" style="width:18px;"></i>
                </button>
                <button class="icon-btn" onclick="copyNote(${note.id})" title="نسخ">
                    <i data-lucide="copy" style="width:18px;"></i>
                </button>
                <div style="position:relative; display:inline-block;">
                    <button class="icon-btn" onclick="toggleColorPicker(event,${note.id})" title="تغيير اللون">
                        <i data-lucide="palette" style="width:18px;"></i>
                    </button>
                    <!-- لوحة اختيار ألوان الخلفية -->
                    <div class="color-options" id="colors-${note.id}">
                        ${noteColors.map(c => `
                            <div class="color-dot"
                                 style="background:${c === "transparent" ? "white" : c}"
                                 onclick="updateNoteColor(${note.id},'${c}')">
                            </div>
                        `).join("")}
                    </div>
                </div>
                <button class="icon-btn ${note.pinned ? "active" : ""}" onclick="togglePin(${note.id})" title="تثبيت">
                    <i data-lucide="pin" style="width:18px;"></i>
                </button>
                <button class="icon-btn ${note.favorite ? "fav-active" : ""}" onclick="toggleFavorite(${note.id})" title="تفضيل">
                    <i data-lucide="star" style="width:18px;"></i>
                </button>
                <button class="icon-btn danger" onclick="moveToTrash(${note.id})" title="حذف">
                    <i data-lucide="trash" style="width:18px;"></i>
                </button>
            `;
        }

        /* إنشاء عنصر البطاقة */
        const card = document.createElement("div");
        /* إضافة "note-colored" عند وجود لون مخصص لتفعيل قاعدة CSS الخاصة بالنص */
        card.className = `note-card ${note.pinned ? "pinned" : ""} ${hasCustomColor ? "note-colored" : ""}`;
        if (cardStyle) card.setAttribute("style", cardStyle);

        /* محتوى البطاقة الداخلي */
        card.innerHTML = `
            <span class="badge ${badgeClass}">${currentTab === "trash" ? "محذوفة" : note.category}</span>
            <h3>
                ${note.pinned   ? '<i data-lucide="pin"  style="width:18px; color:var(--accent); fill:var(--accent);"></i>' : ""}
                ${note.favorite ? '<i data-lucide="star" style="width:18px; color:var(--accent); fill:var(--accent);"></i>' : ""}
                ${note.title}
            </h3>
            <p>${note.content}</p>
            <div class="note-meta">
                <div><i data-lucide="calendar" style="width:12px; display:inline; vertical-align:middle;"></i> ${note.createdDate}</div>
                ${note.edited ? `<div style="font-style:italic;"><i data-lucide="clock" style="width:12px; display:inline; vertical-align:middle;"></i> آخر تعديل: ${note.lastModified}</div>` : ""}
            </div>
            <div class="note-actions">${actionsHtml}</div>
        `;
        notesContainer.appendChild(card);
    });

    /* إعادة تفعيل أيقونات Lucide بعد إضافة العناصر الجديدة */
    lucide.createIcons();
    updateStats();
}

/* ====================================================
   إضافة ملاحظة جديدة أو حفظ التعديلات
==================================================== */
function addOrUpdateNote() {
    const title   = titleInput.value.trim();
    const content = contentInput.value.trim();

    /* التحقق من وجود عنوان */
    if (!title) { showToast("العنوان مطلوب"); return; }

    const now = new Date().toLocaleString("ar-EG");

    if (editId) {
        /* تحديث ملاحظة موجودة */
        const idx  = notes.findIndex(n => n.id === editId);
        notes[idx] = { ...notes[idx], title, content, category: categoryInput.value, lastModified: now, edited: true };
        editId = null;
        addBtn.querySelector("#btnText").textContent = "إضافة ملاحظة";
        showToast("تم تحديث الملاحظة بنجاح");
    } else {
        /* إضافة ملاحظة جديدة */
        notes.push({
            id: Date.now(),
            title, content,
            category: categoryInput.value,
            createdDate: now,
            pinned: false,
            favorite: false,
            edited: false,
            color: "transparent" /* اللون الافتراضي */
        });
        showToast("تمت إضافة الملاحظة");
    }

    /* تفريغ حقول النموذج */
    titleInput.value   = "";
    contentInput.value = "";
    saveNotes();
    renderNotes();
}

/* ====================================================
   إجراءات الملاحظات
==================================================== */

/* تحميل بيانات الملاحظة في النموذج للتعديل */
window.editNote = (id) => {
    const note = notes.find(n => n.id === id);
    titleInput.value    = note.title;
    contentInput.value  = note.content;
    categoryInput.value = note.category;
    editId = id;
    addBtn.querySelector("#btnText").textContent = "حفظ التعديلات";
    window.scrollTo({ top: 0, behavior: "smooth" });
    titleInput.focus();
};

/* نسخ محتوى الملاحظة إلى الحافظة */
window.copyNote = (id) => {
    const note = notes.find(n => n.id === id);
    const tmp  = document.createElement("textarea");
    tmp.value  = `${note.title}\n\n${note.content}`;
    document.body.appendChild(tmp);
    tmp.select();
    document.execCommand("copy");
    document.body.removeChild(tmp);
    showToast("تم نسخ النص للحافظة");
};

/* تثبيت أو إلغاء تثبيت الملاحظة */
window.togglePin = (id) => {
    const note = notes.find(n => n.id === id);
    note.pinned = !note.pinned;
    saveNotes(); renderNotes();
};

/* إضافة الملاحظة إلى المفضلة أو إزالتها */
window.toggleFavorite = (id) => {
    const note = notes.find(n => n.id === id);
    note.favorite = !note.favorite;
    saveNotes(); renderNotes();
};

/* نقل الملاحظة إلى سلة المحذوفات */
window.moveToTrash = (id) => {
    const idx  = notes.findIndex(n => n.id === id);
    const note = notes.splice(idx, 1)[0];
    trash.push(note);
    saveNotes(); renderNotes();
    showToast("تم نقل الملاحظة لسلة المحذوفات");
};

/* استعادة ملاحظة من سلة المحذوفات */
window.restoreNote = (id) => {
    const idx  = trash.findIndex(n => n.id === id);
    const note = trash.splice(idx, 1)[0];
    notes.push(note);
    saveNotes(); renderNotes();
    showToast("تمت استعادة الملاحظة");
};

/* ====================================================
   منتقي ألوان البطاقة
==================================================== */

/* إظهار أو إخفاء لوحة اختيار اللون */
window.toggleColorPicker = (e, id) => {
    e.stopPropagation(); /* منع إغلاقها فوراً بحدث النقر العام */
    const picker    = document.getElementById(`colors-${id}`);
    const isVisible = picker.style.display === "grid";
    /* إغلاق جميع اللوحات المفتوحة */
    document.querySelectorAll(".color-options").forEach(p => (p.style.display = "none"));
    picker.style.display = isVisible ? "none" : "grid";
};

/* تطبيق اللون المختار على الملاحظة وحفظه */
window.updateNoteColor = (id, color) => {
    const note = notes.find(n => n.id === id);
    if (note) { note.color = color; saveNotes(); renderNotes(); }
};

/* إغلاق لوحة اختيار الألوان عند النقر خارجها */
document.addEventListener("click", () => {
    document.querySelectorAll(".color-options").forEach(p => (p.style.display = "none"));
});

/* ====================================================
   نافذة تأكيد الحذف النهائي
==================================================== */

/* طلب تأكيد الحذف النهائي للملاحظة */
window.askPermanentDelete = (id) => {
    actionTargetId = id;
    actionType     = "delete_permanent";
    document.getElementById("confirmModal").style.display = "flex";
};

/* إغلاق نافذة التأكيد */
window.closeModal = () => {
    document.getElementById("confirmModal").style.display = "none";
};

/* تنفيذ الحذف النهائي بعد التأكيد */
document.getElementById("confirmActionBtn").onclick = () => {
    if (actionType === "delete_permanent") {
        trash = trash.filter(n => n.id !== actionTargetId);
    }
    saveNotes(); renderNotes(); closeModal();
    showToast("تم الحذف بشكل نهائي");
};

/* ====================================================
   تبديل الوضع (ليلي / نهاري)
==================================================== */
themeToggle.addEventListener("click", () => {
    const isDark = document.body.classList.toggle("dark");
    /* تغيير أيقونة الزر حسب الوضع */
    document.getElementById("themeIcon").setAttribute("data-lucide", isDark ? "sun" : "moon");
    localStorage.setItem("notes_theme", isDark ? "dark" : "light");
    lucide.createIcons();
    renderNotes(); /* إعادة العرض لتطبيق ألوان النص الصحيحة */
});

/* تطبيق الوضع المحفوظ مسبقاً عند تحميل الصفحة */
if (localStorage.getItem("notes_theme") === "dark") {
    document.body.classList.add("dark");
    document.getElementById("themeIcon").setAttribute("data-lucide", "sun");
}

/* ====================================================
   المساعد الذكي
==================================================== */

/* إظهار أو إخفاء لوحة المحادثة مع المساعد */
window.toggleAI = () => {
    const panel = document.getElementById("aiPanel");
    panel.style.display = panel.style.display === "flex" ? "none" : "flex";
};

/* ----------------------------------------
   اكتشاف طلب التلخيص من نص المستخدم
   يدعم الأنماط العربية التالية:
   - "لخص لي الملاحظة التي عنوانها: كذا"
   - "لخص ملاحظة: كذا"
   - "ملخص: كذا"
   - "لخص كذا"
---------------------------------------- */
function extractSummarizeTitle(query) {
    const patterns = [
        /* النمط الكامل: "لخص لي الملاحظة التي عنوانها: ..." */
        /لخص.*?(?:ملاحظة|الملاحظة).*?(?:عنوانها|عنوانه|اسمها|اسمه)[:\s]+(.+)/i,
        /* نمط "لخص ملاحظة: ..." */
        /لخص\s+(?:لي\s+)?(?:ملاحظة|الملاحظة)[:\s]+(.+)/i,
        /* نمط "ملخص: ..." */
        /ملخص[:\s]+(.+)/i,
        /* نمط بسيط "لخص ..." */
        /^لخص\s+(.+)/i,
    ];
    for (const pattern of patterns) {
        const match = query.match(pattern);
        if (match) return match[1].trim();
    }
    return null;
}

/* البحث عن ملاحظة بالعنوان (مطابقة جزئية) */
function findNoteByTitle(title) {
    const q = title.toLowerCase();
    /* أولاً: مطابقة تامة */
    let found = notes.find(n => n.title.toLowerCase() === q);
    /* ثانياً: مطابقة جزئية في العنوان */
    if (!found) found = notes.find(n => n.title.toLowerCase().includes(q) || q.includes(n.title.toLowerCase()));
    return found || null;
}

/* ====================================================
   توليد ملخص محلي بدون الحاجة لـ API خارجي
   يُستخدم احتياطياً عند غياب مفتاح Gemini
==================================================== */
function localSummarize(note) {
    const words    = note.content.split(/\s+/).filter(Boolean);
    const sentences = note.content.split(/[.!؟\n]+/).filter(s => s.trim().length > 5);
    const wordCount = words.length;

    /* استخراج الجملة الأولى كمقدمة */
    const firstSentence = sentences[0]?.trim() || note.content.slice(0, 100);

    /* إحصائيات أساسية */
    const stats = `📊 عدد الكلمات: ${wordCount} | الفئة: ${note.category} | التاريخ: ${note.createdDate}`;

    if (wordCount <= 20) {
        /* الملاحظة قصيرة جداً، لا داعي للتلخيص */
        return `📝 ملخص ملاحظة "${note.title}":\n\nالملاحظة قصيرة: ${note.content}\n\n${stats}`;
    }

    /* للملاحظات المتوسطة والطويلة */
    const preview = wordCount > 50
        ? words.slice(0, 40).join(" ") + "..."
        : note.content;

    return `📝 ملخص ملاحظة "${note.title}":\n\n${firstSentence}.\n\n${stats}\n\nللاطلاع على المحتوى الكامل أضف مفتاح Gemini API.`;
}

/* إرسال طلب إلى Gemini API مع إعادة المحاولة تلقائياً */
async function geminiRequest(prompt, systemMsg = "") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent`;
    let retries = 0;
    while (retries < 5) {
        try {
            const res = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": apiKey          // ← المفتاح في الـ header مثل curl
                },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    systemInstruction: systemMsg ? { parts: [{ text: systemMsg }] } : undefined
                })
            });
            const data = await res.json();
            
            // عرض الخطأ إذا رجع الـ API خطأ
            if (data.error) return `❌ خطأ من API: ${data.error.message}`;
            
            return data.candidates?.[0]?.content?.parts?.[0]?.text || "عذراً، لم يُرجع الذكاء الاصطناعي نتيجة.";
        } catch (err) {
            retries++;
            await new Promise(r => setTimeout(r, Math.pow(2, retries) * 1000));
        }
    }
    return "فشل الاتصال بالذكاء الاصطناعي بعد عدة محاولات.";
}

/* المعالج الرئيسي لإرسال رسائل المساعد */
window.askAI = async () => {
    const query = aiInput.value.trim();
    if (!query) return;

    /* إضافة رسالة المستخدم إلى المحادثة */
    const userMsg       = document.createElement("div");
    userMsg.className   = "ai-msg user";
    userMsg.textContent = query;
    aiMessages.appendChild(userMsg);
    aiInput.value = "";
    aiMessages.scrollTop = aiMessages.scrollHeight;

    /* رسالة "جاري التفكير..." أثناء المعالجة */
    const botMsg       = document.createElement("div");
    botMsg.className   = "ai-msg bot";
    botMsg.textContent = "جاري التفكير...";
    aiMessages.appendChild(botMsg);
    aiMessages.scrollTop = aiMessages.scrollHeight;

    /* ====================================================
       الكشف عن طلب التلخيص بالعنوان
       مثال: "لخص لي الملاحظة التي عنوانها: اجتماع العمل"
    ==================================================== */
    const titleToSummarize = extractSummarizeTitle(query);

    if (titleToSummarize) {
        const targetNote = findNoteByTitle(titleToSummarize);

        if (!targetNote) {
            /* لم يُعثر على الملاحظة */
            botMsg.textContent = `❌ لم أجد ملاحظة بعنوان "${titleToSummarize}".\nتحقق من صحة العنوان أو استخدم جزءاً منه.`;
            return;
        }

        if (apiKey) {
            /* استخدام Gemini لتوليد ملخص ذكي حقيقي */
            const prompt = `لخص الملاحظة التالية بشكل مختصر ومفيد بالعربية:\n\nالعنوان: ${targetNote.title}\nالمحتوى:\n${targetNote.content}`;
            botMsg.textContent = await geminiRequest(prompt);
        } else {
            /* استخدام الملخص المحلي عند غياب مفتاح API */
            botMsg.textContent = localSummarize(targetNote);
        }

        aiMessages.scrollTop = aiMessages.scrollHeight;
        return; /* الخروج بعد معالجة طلب التلخيص */
    }

    /* ====================================================
       الطلبات العامة: إرسالها لـ Gemini أو عرض رسالة توجيهية
    ==================================================== */
    if (!apiKey) {
        /* رسالة توجيهية عند غياب مفتاح API */
        botMsg.textContent =
            "⚠️ لاستخدام المساعد الذكي بشكل كامل أضف مفتاح Gemini API.\n\n" +
            "💡 يمكنك الآن طلب تلخيص أي ملاحظة مباشرة:\n" +
            'مثال: "لخص لي الملاحظة التي عنوانها: اسم الملاحظة"';
        aiMessages.scrollTop = aiMessages.scrollHeight;
        return;
    }

    /* بناء السياق من جميع الملاحظات الحالية لـ Gemini */
    const context = notes.map(n => `عنوان: ${n.title}\nمحتوى: ${n.content}`).join("\n---\n");
    const system  = `أنت مساعد ذكي لتطبيق ملاحظات. هذه هي ملاحظات المستخدم:\n${context}\nساعد المستخدم بناءً عليها.`;

    botMsg.textContent = await geminiRequest(query, system);
    aiMessages.scrollTop = aiMessages.scrollHeight;
};

/* ====================================================
   ربط الأحداث والتهيئة الأولية
==================================================== */

/* زر إضافة / حفظ الملاحظة */
addBtn.addEventListener("click", addOrUpdateNote);

/* تحديث العرض عند تغيير البحث أو الفلاتر */
searchInput.addEventListener("input", renderNotes);
filterCategory.addEventListener("change", renderNotes);
sortNotes.addEventListener("change", renderNotes);

/* إرسال رسالة المساعد بضغط Enter */
aiInput.addEventListener("keypress", e => { if (e.key === "Enter") askAI(); });

/* عرض الملاحظات عند تحميل الصفحة */
renderNotes();