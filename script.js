// === 設定・データ ===
const defaultData = [
    {
        id: 'cat_common', name: 'Main',
        tags: [ { id: 't1', label: '#AI', text: '#AI ' }, { id: 't2', label: '#AIart', text: '#AIart ' }, { id: 't3', label: '#Robot', text: '#robot ' } ]
    },
    { id: 'cat_sub', name: 'Sub', tags: [] }
];

const DATA_KEY = 'captionHelperData_v3';
const DRAFTS_KEY = 'captionHelperDrafts';

let appData = JSON.parse(localStorage.getItem(DATA_KEY)) || defaultData;
let drafts = JSON.parse(localStorage.getItem(DRAFTS_KEY)) || ['', '', '', '', ''];

let currentCategoryIndex = 0;
let currentDraftIndex = 0;

let editingTagId = null;
let contextTagId = null;
let dragSrcEl = null;

const editor = document.getElementById('main-editor');
const charCount = document.getElementById('char-count');
const modal = document.getElementById('tag-modal');
const contextMenu = document.getElementById('context-menu');
const menuBackdrop = document.getElementById('menu-backdrop');

// === 初期化 ===
function init() {
    if (!localStorage.getItem(DATA_KEY) && localStorage.getItem('captionHelperData')) {
        appData = JSON.parse(localStorage.getItem('captionHelperData'));
    }
    renderTabs();
    renderTags();
    switchDraft(0);
}

// === ドラフト機能 ===
function switchDraft(index) {
    drafts[currentDraftIndex] = editor.value;
    saveDrafts();
    document.querySelectorAll('.draft-tab').forEach((el, idx) => el.classList.toggle('active', idx === index));
    currentDraftIndex = index;
    editor.value = drafts[index] || '';
    updateCharCount();
    editor.focus();
}
function saveDrafts() {
    drafts[currentDraftIndex] = editor.value;
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
}
editor.addEventListener('input', () => { updateCharCount(); saveDrafts(); });

// === 描画ロジック ===
function renderTabs() {
    const tabsContainer = document.getElementById('category-tabs');
    tabsContainer.innerHTML = '';
    appData.forEach((cat, index) => {
        const div = document.createElement('div');
        div.className = `tab ${index === currentCategoryIndex ? 'active' : ''}`;
        div.innerText = cat.name;
        div.onclick = () => { currentCategoryIndex = index; renderTags(); renderTabs(); };
        div.ondblclick = () => renameCategory(index);
        tabsContainer.appendChild(div);
    });
    const addBtn = document.createElement('div');
    addBtn.className = 'add-tab-btn';
    addBtn.innerText = '+';
    addBtn.onclick = addCategory;
    tabsContainer.appendChild(addBtn);
}

function renderTags() {
    const container = document.getElementById('tag-container');
    container.innerHTML = '';
    appData[currentCategoryIndex].tags.forEach(tag => {
        const btn = document.createElement('button');
        btn.className = 'tag-btn';
        btn.innerText = tag.label;
        btn.dataset.id = tag.id;
        
        // Drag & Drop (PC用)
        btn.draggable = true;
        btn.addEventListener('dragstart', handleDragStart);
        btn.addEventListener('dragover', handleDragOver);
        btn.addEventListener('dragleave', handleDragLeave);
        btn.addEventListener('drop', handleDrop);
        btn.addEventListener('dragend', handleDragEnd);

        // クリック（挿入）
        btn.onclick = () => insertAtCursor(tag.text);

        // 右クリック（PCメニュー）
        btn.oncontextmenu = (e) => {
            e.preventDefault();
            showContextMenu(e.clientX, e.clientY, tag.id);
        };

        // スマホ長押し（タッチのみ）
        setupLongPress(btn, tag.id);

        container.appendChild(btn);
    });
}

// === Drag & Drop (PC) ===
function handleDragStart(e) {
    dragSrcEl = this;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', this.innerHTML);
    this.classList.add('dragging');
}
function handleDragOver(e) {
    if (e.preventDefault) e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (this !== dragSrcEl) this.classList.add('drag-over');
    return false;
}
function handleDragLeave() { this.classList.remove('drag-over'); }
function handleDrop(e) {
    if (e.stopPropagation) e.stopPropagation();
    this.classList.remove('drag-over');
    if (dragSrcEl !== this) {
        const tags = appData[currentCategoryIndex].tags;
        const srcIdx = tags.findIndex(t => t.id === dragSrcEl.dataset.id);
        const targetIdx = tags.findIndex(t => t.id === this.dataset.id);
        if (srcIdx > -1 && targetIdx > -1) {
            const [movedItem] = tags.splice(srcIdx, 1);
            tags.splice(targetIdx, 0, movedItem);
            saveToStorage(); renderTags();
        }
    }
    return false;
}
function handleDragEnd() {
    this.classList.remove('dragging');
    document.querySelectorAll('.tag-btn').forEach(col => col.classList.remove('drag-over'));
}

// === スマホ長押しロジック (タッチデバイス専用) ===
function setupLongPress(element, tagId) {
    let timer;
    const start = (e) => {
        // タッチイベント以外（つまりマウス）は無視して、ドラッグ機能を優先させる
        if (e.type === 'mousedown') return; 

        timer = setTimeout(() => {
            let clientX = e.touches[0].clientX;
            let clientY = e.touches[0].clientY;
            if (navigator.vibrate) navigator.vibrate(50);
            showContextMenu(clientX, clientY, tagId);
        }, 500);
    };
    const end = () => clearTimeout(timer);
    
    // mousedownイベントを除去し、タッチのみに限定
    element.addEventListener('touchstart', start, {passive: true});
    element.addEventListener('touchend', end);
    element.addEventListener('touchmove', end);
}

// === その他機能 ===
function insertAtCursor(text) {
    const startPos = editor.selectionStart;
    const endPos = editor.selectionEnd;
    editor.value = editor.value.substring(0, startPos) + text + editor.value.substring(endPos);
    editor.selectionStart = editor.selectionEnd = startPos + text.length;
    editor.focus();
    saveDrafts(); updateCharCount();
}
function insertDate() {
    const now = new Date();
    insertAtCursor(`${now.getFullYear()}/${('0'+(now.getMonth()+1)).slice(-2)}/${('0'+now.getDate()).slice(-2)} ${('0'+now.getHours()).slice(-2)}:${('0'+now.getMinutes()).slice(-2)} `);
}
function postToX() {
    const text = editor.value;
    if (!text) return alert("テキストが入力されていません");
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
}
function clearEditor() {
    if(confirm(`Draft ${currentDraftIndex + 1} をクリアしますか？`)) {
        editor.value = ''; saveDrafts(); updateCharCount();
    }
}
function copyText() {
    editor.select(); document.execCommand('copy');
    editor.style.backgroundColor = '#003311';
    setTimeout(() => editor.style.backgroundColor = '#222', 200);
    editor.selectionStart = editor.selectionEnd = editor.value.length;
}
function updateCharCount() { charCount.innerText = editor.value.length + " chars"; }

// === コンテキストメニュー ===
function showContextMenu(x, y, tagId) {
    contextTagId = tagId;
    menuBackdrop.style.display = 'block';
    contextMenu.style.display = 'block';
    const rect = contextMenu.getBoundingClientRect();
    let finalX = x, finalY = y;
    if (x + rect.width > window.innerWidth) finalX = window.innerWidth - rect.width - 10;
    if (y + rect.height > window.innerHeight) finalY = window.innerHeight - rect.height - 10;
    contextMenu.style.left = finalX + 'px';
    contextMenu.style.top = finalY + 'px';
}
function closeContextMenu() {
    menuBackdrop.style.display = 'none';
    contextMenu.style.display = 'none';
}
function editContextTag() { if(contextTagId) openTagModal(contextTagId); closeContextMenu(); }
function deleteContextTag() { if(contextTagId) { editingTagId = contextTagId; deleteTag(); } closeContextMenu(); }

// === 保存・編集 ===
function openTagModal(tagId = null) {
    editingTagId = tagId;
    const tag = tagId ? appData[currentCategoryIndex].tags.find(t => t.id === tagId) : null;
    document.getElementById('modal-title').innerText = tagId ? 'Edit Tag' : 'Add New Tag';
    document.getElementById('input-label').value = tag ? tag.label : '';
    document.getElementById('input-text').value = tag ? tag.text : '';
    document.getElementById('btn-delete').style.visibility = tagId ? 'visible' : 'hidden';
    modal.style.display = 'flex';
}
function saveTag() {
    const label = document.getElementById('input-label').value;
    const text = document.getElementById('input-text').value;
    if (!label || !text) return;
    if (editingTagId) {
        const t = appData[currentCategoryIndex].tags.find(t => t.id === editingTagId);
        if(t) { t.label = label; t.text = text; }
    } else {
        appData[currentCategoryIndex].tags.push({ id: Date.now().toString(), label, text });
    }
    saveToStorage(); closeModal(); renderTags();
}
function deleteTag() {
    if(confirm('Delete this tag?')) {
        appData[currentCategoryIndex].tags = appData[currentCategoryIndex].tags.filter(t => t.id !== editingTagId);
        saveToStorage(); closeModal(); renderTags();
    }
}
function closeModal() { modal.style.display = 'none'; }
function addCategory() {
    const name = prompt("Category Name:", "New Category");
    if(name) { appData.push({ id: 'cat_' + Date.now(), name, tags: [] }); currentCategoryIndex = appData.length - 1; saveToStorage(); renderTabs(); renderTags(); }
}
function renameCategory(index) {
    const name = prompt("Rename:", appData[index].name);
    if(name) { appData[index].name = name; saveToStorage(); renderTabs(); }
}
function saveToStorage() { localStorage.setItem(DATA_KEY, JSON.stringify(appData)); }
function exportData() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(appData));
    const dl = document.createElement('a');
    dl.setAttribute("href", dataStr); dl.setAttribute("download", "caption_helper_backup.json");
    document.body.appendChild(dl); dl.click(); dl.remove();
}
function importData(input) {
    const file = input.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            appData = JSON.parse(e.target.result);
            currentCategoryIndex = 0; saveToStorage(); renderTabs(); renderTags(); alert('Restored!');
        } catch(err) { alert('Invalid JSON'); }
        input.value = '';
    };
    reader.readAsText(file);
}

init();
