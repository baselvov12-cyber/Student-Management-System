"use strict";

const STORAGE_KEY = "ward-student-results-v1";

class Student {
    constructor(name, subject1, subject2, subject3, attendance, id) {
        this.id = id || (window.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
        this.name = String(name).trim();
        this.subject1 = Student.validate(subject1, "درجة المادة الأولى");
        this.subject2 = Student.validate(subject2, "درجة المادة الثانية");
        this.subject3 = Student.validate(subject3, "درجة المادة الثالثة");
        this.attendance = Student.validate(attendance, "نسبة الحضور");
    }

    static validate(value, label) {
        const text = String(value).trim();
        const number = Number(text);
        if (text === "" || !Number.isFinite(number) || number < 0 || number > 100) {
            throw new Error(`${label} يجب أن تكون رقمًا من ٠ إلى ١٠٠.`);
        }
        return number;
    }

    get average() { return (this.subject1 + this.subject2 + this.subject3) / 3; }
}

const form = document.getElementById("studentForm");
const nameInput = document.getElementById("studentName");
const subjectInputs = ["subject1", "subject2", "subject3"].map((id) => document.getElementById(id));
const attendanceInput = document.getElementById("attendance");
const addButton = document.getElementById("addStudentBtn");
const cancelEditButton = document.getElementById("cancelEditBtn");
const errorMessage = document.getElementById("errorMessage");
const studentsContainer = document.getElementById("studentsContainer");
const searchInput = document.getElementById("searchStudents");
const mercyButton = document.getElementById("mercyBtn");
const reportSection = document.getElementById("reportSection");
const clearButton = document.getElementById("clearStudentsBtn");

let students = loadStudents();
let editingId = null;

function loadStudents() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        if (!Array.isArray(saved)) return [];
        return saved.map((item) => new Student(item.name, item.subject1, item.subject2, item.subject3, item.attendance, item.id));
    } catch (error) {
        return [];
    }
}

function saveStudents() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
    } catch (error) {
        showError("تعذر حفظ البيانات على هذا الجهاز. تحققي من مساحة التخزين في المتصفح.");
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function getLevel(average) {
    if (average >= 50) return { css: "pass", label: "ناجح" };
    if (average >= 40) return { css: "mercy", label: "يحتاج دعمًا" };
    return { css: "fail", label: "دون النجاح" };
}

function formatNumber(value, digits = 0) {
    return Number(value).toLocaleString("ar-EG", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function showError(message) { errorMessage.textContent = message; }

function render() {
    const query = searchInput.value.trim().toLocaleLowerCase("ar");
    const visibleStudents = students.filter((student) => student.name.toLocaleLowerCase("ar").includes(query));
    const passedCount = students.filter((student) => student.average >= 50).length;
    const overallAverage = students.length ? students.reduce((sum, student) => sum + student.average, 0) / students.length : 0;

    document.getElementById("totalStudents").textContent = formatNumber(students.length);
    document.getElementById("overallAverage").textContent = formatNumber(overallAverage, 1);
    document.getElementById("passedStudents").textContent = formatNumber(passedCount);
    document.getElementById("studentCount").textContent = formatNumber(students.length);
    clearButton.hidden = students.length === 0;

    if (!visibleStudents.length) {
        const title = students.length ? "لا توجد نتائج مطابقة" : "قائمتك تبدأ من هنا";
        const hint = students.length ? "جرّبي البحث باسم مختلف." : "أضيفي أول طالب باستخدام النموذج.";
        studentsContainer.innerHTML = `<div class="empty-state"><span aria-hidden="true">✿</span><strong>${title}</strong><p>${hint}</p></div>`;
        return;
    }

    studentsContainer.innerHTML = visibleStudents.map((student) => {
        const level = getLevel(student.average);
        return `<article class="student-item ${level.css}">
            <div class="student-topline"><strong class="student-name">${escapeHTML(student.name)}</strong><span class="student-average">المتوسط ${formatNumber(student.average, 1)} <span class="student-badge ${level.css}">${level.label}</span></span></div>
            <p class="student-details">المواد: ${formatNumber(student.subject1, 1)} · ${formatNumber(student.subject2, 1)} · ${formatNumber(student.subject3, 1)} <span aria-hidden="true">|</span> الحضور: ${formatNumber(student.attendance)}٪</p>
            <div class="student-actions"><button type="button" data-action="edit" data-id="${escapeHTML(student.id)}">تعديل</button><button class="delete-button" type="button" data-action="delete" data-id="${escapeHTML(student.id)}">حذف</button></div>
        </article>`;
    }).join("");
}

function resetForm() {
    form.reset();
    editingId = null;
    addButton.innerHTML = '<span aria-hidden="true">＋</span> إضافة الطالب';
    cancelEditButton.hidden = true;
    document.getElementById("formTitle").textContent = "إضافة طالب جديد";
    errorMessage.textContent = "";
}

form.addEventListener("submit", (event) => {
    event.preventDefault();
    errorMessage.textContent = "";
    try {
        const name = nameInput.value.trim();
        if (!name) throw new Error("من فضلك اكتبي اسم الطالب.");
        const values = subjectInputs.map((input) => input.value);
        const updated = new Student(name, values[0], values[1], values[2], attendanceInput.value, editingId || undefined);
        if (editingId) {
            students = students.map((student) => student.id === editingId ? updated : student);
        } else {
            students.push(updated);
        }
        saveStudents();
        render();
        resetForm();
        reportSection.hidden = true;
        nameInput.focus();
    } catch (error) {
        showError(`⚠ ${error.message}`);
    }
});

cancelEditButton.addEventListener("click", resetForm);
form.addEventListener("input", () => { errorMessage.textContent = ""; });
searchInput.addEventListener("input", render);

studentsContainer.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const student = students.find((item) => item.id === button.dataset.id);
    if (!student) return;

    if (button.dataset.action === "edit") {
        editingId = student.id;
        nameInput.value = student.name;
        subjectInputs[0].value = student.subject1;
        subjectInputs[1].value = student.subject2;
        subjectInputs[2].value = student.subject3;
        attendanceInput.value = student.attendance;
        document.getElementById("formTitle").textContent = "تعديل بيانات الطالب";
        addButton.innerHTML = "حفظ التعديلات";
        cancelEditButton.hidden = false;
        errorMessage.textContent = "";
        form.scrollIntoView({ behavior: "smooth", block: "center" });
        nameInput.focus({ preventScroll: true });
        return;
    }

    if (window.confirm(`هل تريدين حذف بيانات ${student.name}؟`)) {
        students = students.filter((item) => item.id !== student.id);
        if (editingId === student.id) resetForm();
        saveStudents();
        render();
        reportSection.hidden = true;
    }
});

clearButton.addEventListener("click", () => {
    if (!students.length || !window.confirm("هل تريدين حذف جميع بيانات الطلاب؟ لا يمكن التراجع عن هذا الإجراء.")) return;
    students = [];
    resetForm();
    saveStudents();
    render();
    reportSection.hidden = true;
});

mercyButton.addEventListener("click", () => {
    if (!students.length) {
        reportSection.hidden = false;
        reportSection.innerHTML = '<h2>لا توجد بيانات بعد</h2><p>أضيفي الطلاب أولًا لإعداد التقرير.</p>';
        reportSection.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
    }
    const eligible = students.filter((student) => student.average >= 40 && student.average < 50);
    const adjustedTotal = students.reduce((sum, student) => sum + (student.average >= 40 && student.average < 50 ? Math.min(student.average + 5, 100) : student.average), 0);
    const adjustedAverage = adjustedTotal / students.length;
    const eligibleDetails = eligible.length
        ? `<ul class="report-list">${eligible.map((student) => `<li><strong>${escapeHTML(student.name)}</strong>: ${formatNumber(student.average, 2)} ← ${formatNumber(Math.min(student.average + 5, 100), 2)}</li>`).join("")}</ul>`
        : "<p>لا يوجد طلاب مستحقون للرأفة حاليًا.</p>";

    reportSection.innerHTML = `<h2>✿ التقرير النهائي</h2>
        <div class="report-summary"><div><span>إجمالي الطلاب</span><strong>${formatNumber(students.length)}</strong></div><div><span>المستحقون للرأفة</span><strong>${formatNumber(eligible.length)}</strong></div><div><span>المتوسط بعد الرأفة</span><strong>${formatNumber(adjustedAverage, 2)}</strong></div></div>
        <h3 class="h6 mt-3 fw-bold">تفاصيل الطلاب المستحقين</h3>${eligibleDetails}
        <div class="report-actions"><button type="button" id="printReportBtn" class="btn btn-light">طباعة التقرير</button></div>`;
    reportSection.hidden = false;
    reportSection.scrollIntoView({ behavior: "smooth", block: "center" });
});

reportSection.addEventListener("click", (event) => {
    if (event.target.closest("#printReportBtn")) window.print();
});

render();
