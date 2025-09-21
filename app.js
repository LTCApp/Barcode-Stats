// إخفاء شاشة التحميل عند تحميل التطبيق
window.addEventListener('load', () => {
  setTimeout(() => {
    const loadingScreen = document.getElementById('loadingScreen');
    const mainContent = document.getElementById('mainContent');
    
    if (loadingScreen && mainContent) {
      loadingScreen.style.animation = 'fadeOut 0.5s ease-out forwards';
      setTimeout(() => {
        loadingScreen.style.display = 'none';
        mainContent.classList.remove('hidden');
        mainContent.style.animation = 'fadeIn 0.5s ease-out';
        
        // تحميل بيانات ملف Excel المحفوظة
        loadExcelData();
        
        // تحديث عرض زر التحميل
        updateUploadButtonDisplay();
        
        // عرض رسالة ترحيبية
        if (!excelLoaded) {
          showToast('مرحباً! قم برفع ملف الأكواد للبدء', 3000);
        }
      }, 500);
    }
  }, 1500);
});

// DOM Elements - تخزين مؤقت للعناصر لتحسين الأداء
const elements = {};
function getElement(id) {
  if (!elements[id]) {
    elements[id] = document.getElementById(id);
  }
  return elements[id];
}

const scanBtn = getElement('scanBtn');
const uploadBtn = getElement('uploadBtn');
const fileInput = getElement('fileInput');
const exportBtn = getElement('exportBtn');
const clearBtn = getElement('clearBtn');
const barcodeListEl = getElement('barcodeList');
const scannerModal = getElement('scannerModal');
const readerDiv = getElement('reader');
const videoEl = getElement('video');
const flashBtn = getElement('flashBtn');
const closeScannerBtn = getElement('closeScanner');
const manualInput = getElement('manualInput');
const addManualBtn = getElement('addManualBtn');
const toast = getElement('toast');
const scanSound = getElement('scanSound');
const searchInput = getElement('searchInput');
const emptyState = getElement('emptyState');
const confirmModal = getElement('confirmModal');
const confirmMessage = getElement('confirmMessage');
const confirmYes = getElement('confirmYes');
const confirmNo = getElement('confirmNo');
const closeConfirm = getElement('closeConfirm');

// عناصر الإحصائيات
const totalCountEl = getElement('totalCount');
const availableCountEl = getElement('availableCount');
const unavailableCountEl = getElement('unavailableCount');

// State - متغيرات الحالة العامة
let barcodes = JSON.parse(localStorage.getItem('barcodes') || '[]');
let filteredBarcodes = [...barcodes];
let scanning = false;
let useBarcodeDetector = ('BarcodeDetector' in window);
let detector = null;
let stream = null;
let track = null;
let torchOn = false;
let html5QrCode = null;
let currentAction = null;
let currentBarcodeIndex = null;

// متغيرات جديدة لإدارة ملف Excel
let validBarcodes = new Set(); // استخدام Set لسرعة البحث
let excelLoaded = false;
let excelFileName = ''; // اسم الملف المحمل

// تحميل بيانات ملف Excel من التخزين المحلي
function loadExcelData() {
  try {
    const savedValidBarcodes = localStorage.getItem('validBarcodes');
    const savedExcelLoaded = localStorage.getItem('excelLoaded');
    const savedExcelFileName = localStorage.getItem('excelFileName');
    
    if (savedValidBarcodes && savedExcelLoaded === 'true') {
      const barcodesArray = JSON.parse(savedValidBarcodes);
      validBarcodes = new Set(barcodesArray);
      excelLoaded = true;
      excelFileName = savedExcelFileName || 'ملف الأكواد';
      
      console.log(`📊 تم استرجاع ${validBarcodes.size} كود من التخزين المحلي`);
      showToast(`✅ تم استرجاع ملف الأكواد (${validBarcodes.size} كود)`, 3000);
      
      // تحديث عرض زر التحميل
      updateUploadButtonDisplay();
    }
  } catch (error) {
    console.error('خطأ في تحميل بيانات Excel:', error);
    // إعادة تعيين في حالة الخطأ
    validBarcodes.clear();
    excelLoaded = false;
    excelFileName = '';
  }
}

// حفظ بيانات ملف Excel في التخزين المحلي
function saveExcelData() {
  try {
    const barcodesArray = Array.from(validBarcodes);
    localStorage.setItem('validBarcodes', JSON.stringify(barcodesArray));
    localStorage.setItem('excelLoaded', excelLoaded.toString());
    localStorage.setItem('excelFileName', excelFileName);
    console.log('تم حفظ بيانات Excel في التخزين المحلي');
    
    // تحديث عرض زر التحميل
    updateUploadButtonDisplay();
  } catch (error) {
    console.error('خطأ في حفظ بيانات Excel:', error);
  }
}

// تحديث عرض زر التحميل بناء على حالة ملف Excel
function updateUploadButtonDisplay() {
  if (!uploadBtn) return;
  
  const uploadIcon = uploadBtn.querySelector('i');
  const uploadText = uploadBtn.querySelector('.btn-text');
  
  if (excelLoaded) {
    // عرض مؤشر بأن الملف محمل
    uploadBtn.classList.add('excel-loaded');
    
    if (uploadIcon) {
      uploadIcon.className = 'fa-solid fa-check-circle';
    }
    
    if (uploadText) {
      uploadText.textContent = 'محمل ✓';
    }
    
    uploadBtn.title = `ملف محمل: ${excelFileName || 'ملف الأكواد'} (${validBarcodes.size} كود)`;
  } else {
    // عرض عادي لرفع ملف
    uploadBtn.classList.remove('excel-loaded');
    
    if (uploadIcon) {
      uploadIcon.className = 'fa-solid fa-upload';
    }
    
    if (uploadText) {
      uploadText.textContent = 'رفع';
    }
    
    uploadBtn.title = 'رفع ملف الأكواد';
  }
}

// وظيفة الإشعار الصوتي باللغة العربية
function speakArabic(text) {
  try {
    // التحقق من دعم Web Speech API
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ar-SA'; // اللغة العربية السعودية
      utterance.rate = 0.8; // سرعة متوسطة
      utterance.pitch = 1; // نبرة عادية
      utterance.volume = 0.9; // صوت عالي
      
      // محاولة العثور على صوت عربي
      const voices = speechSynthesis.getVoices();
      const arabicVoice = voices.find(voice => 
        voice.lang.includes('ar') || 
        voice.name.includes('Arabic') ||
        voice.name.includes('عربي')
      );
      
      if (arabicVoice) {
        utterance.voice = arabicVoice;
        console.log('استخدام صوت عربي:', arabicVoice.name);
      }
      
      speechSynthesis.speak(utterance);
      console.log('تم تشغيل الإشعار الصوتي:', text);
    } else {
      console.warn('المتصفح لا يدعم الإشعار الصوتي');
    }
  } catch (error) {
    console.error('خطأ في الإشعار الصوتي:', error);
  }
}

// تهيئة الأصوات المتاحة عند تحميل الصفحة
function initVoices() {
  if ('speechSynthesis' in window) {
    // ضمان تحميل قائمة الأصوات
    speechSynthesis.getVoices();
    
    // مستمع للأصوات الجديدة
    speechSynthesis.onvoiceschanged = () => {
      const voices = speechSynthesis.getVoices();
      const arabicVoices = voices.filter(voice => 
        voice.lang.includes('ar') || 
        voice.name.includes('Arabic') ||
        voice.name.includes('عربي')
      );
      
      if (arabicVoices.length > 0) {
        console.log('الأصوات العربية المتاحة:', arabicVoices.map(v => v.name));
      } else {
        console.log('لا توجد أصوات عربية متاحة، سيتم استخدام الصوت الافتراضي');
      }
    };
  }
}

// تهيئة الأصوات عند تحميل الصفحة
window.addEventListener('load', initVoices);

// إظهار شعار التحذير على شاشة الكاميرا للباركودات غير المعروفة
function showRescanWarning() {
  const warningElement = document.getElementById('rescanWarning');
  if (warningElement) {
    // إظهار الشعار
    warningElement.classList.remove('hidden');
    
    // إخفاء الشعار بعد 3 ثوان
    setTimeout(() => {
      warningElement.classList.add('hidden');
    }, 3000);
  }
}

// رفع ملف Excel من الجهاز
function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  showToast('🔄 جاري تحميل ملف الأكواد...', 1000);
  
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      
      // قراءة أول ورقة عمل
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      
      // تحويل البيانات إلى JSON
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      
      // استخراج أكواد الباركود (تجاهل العنوان في الصف الأول)
      validBarcodes.clear();
      let validCount = 0;
      
      for (let i = 1; i < jsonData.length; i++) {
        if (jsonData[i][0]) {
          const code = jsonData[i][0].toString().trim();
          if (code && /^[0-9]+$/.test(code)) {
            validBarcodes.add(code);
            validCount++;
          }
        }
      }
      
      excelLoaded = true;
      excelFileName = file.name;
      
      // حفظ البيانات في التخزين المحلي
      saveExcelData();
      
      showToast(`✅ تم تحميل ${validCount} كود من الملف بنجاح`, 3000);
      console.log(`📊 تم تحميل ${validCount} كود صالح من ملف Excel`);
      console.log(`💾 تم حفظ بيانات الملف: ${excelFileName}`);
      
    } catch (error) {
      console.error('خطأ في قراءة ملف Excel:', error);
      showToast('❌ فشل في قراءة الملف - تأكد من صيغة Excel', 3000);
      excelLoaded = false;
      excelFileName = '';
      
      // مسح البيانات المحفوظة في حالة الخطأ
      localStorage.removeItem('validBarcodes');
      localStorage.removeItem('excelLoaded');
      localStorage.removeItem('excelFileName');
      
      // تحديث عرض زر التحميل
      updateUploadButtonDisplay();
    }
  };
  
  reader.onerror = function() {
    showToast('❌ خطأ في قراءة الملف', 2000);
    excelLoaded = false;
    excelFileName = '';
    
    // مسح البيانات المحفوظة في حالة الخطأ
    localStorage.removeItem('validBarcodes');
    localStorage.removeItem('excelLoaded');
    localStorage.removeItem('excelFileName');
    
    // تحديث عرض زر التحميل
    updateUploadButtonDisplay();
  };
  
  reader.readAsArrayBuffer(file);
  
  // إعادة تعيين input للسماح برفع نفس الملف مرة أخرى
  event.target.value = '';
}

// إضافة مستمع الأحداث لزر رفع الملف
if (uploadBtn && fileInput) {
  uploadBtn.addEventListener('click', () => {
    fileInput.click();
  });
  
  fileInput.addEventListener('change', handleFileUpload);
}

// التحقق من صحة الباركود
function isValidBarcode(value) {
  if (!excelLoaded) {
    // إذا لم يتم تحميل ملف Excel، السماح بجميع الأكواد الرقمية
    return /^[0-9]+$/.test(value);
  }
  
  // التحقق من وجود الباركود في ملف Excel
  return validBarcodes.has(value.trim());
}

// Helpers - دوال مساعدة محسّنة
function save() {
  localStorage.setItem('barcodes', JSON.stringify(barcodes));
  updateStats(true); // تحديث فوري للإحصائيات
}

// تحسين دالة updateStats لتجنب تحديث DOM المتكرر مع تحسينات إضافية
let statsUpdateTimeout = null;
let lastStatsData = null;
function updateStats(force = false) {
  // في حالة force، تحديث فوري
  if (force) {
    if (statsUpdateTimeout) {
      clearTimeout(statsUpdateTimeout);
      statsUpdateTimeout = null;
    }
    performStatsUpdate();
    return;
  }
  
  if (statsUpdateTimeout) {
    clearTimeout(statsUpdateTimeout);
  }
  
  statsUpdateTimeout = setTimeout(() => performStatsUpdate(), 50);
}

// دالة تحديث الإحصائيات الفعلية
function performStatsUpdate() {
  const total = barcodes.length;
  const available = barcodes.filter(b => b.available).length;
  const unavailable = total - available;
  
  const currentStats = { total, available, unavailable };
  
  // تجنب تحديث DOM إذا لم تتغير الإحصائيات
  if (lastStatsData && 
      lastStatsData.total === total && 
      lastStatsData.available === available && 
      lastStatsData.unavailable === unavailable) {
    return;
  }
  
  lastStatsData = currentStats;
  
  // تحديث DOM بكفاءة أكبر
  if (totalCountEl && totalCountEl.textContent !== total.toString()) {
    totalCountEl.textContent = total;
  }
  if (availableCountEl && availableCountEl.textContent !== available.toString()) {
    availableCountEl.textContent = available;
  }
  if (unavailableCountEl && unavailableCountEl.textContent !== unavailable.toString()) {
    unavailableCountEl.textContent = unavailable;
  }
}

function showToast(msg, time = 2600) {
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), time);
}

// تحسين دالة renderList لتقليل manipulations DOM مع تحسينات إضافية
let renderTimeout = null;
let lastRenderedData = '';
function renderList(barcodesToRender = filteredBarcodes, force = false) {
  if (!barcodeListEl) return;
  
  // في حالة force أو إضافة باركود جديد، تحديث فوري
  if (force) {
    if (renderTimeout) {
      clearTimeout(renderTimeout);
      renderTimeout = null;
    }
    performRender(barcodesToRender);
    return;
  }
  
  // تجميع عمليات الرندر لتحسين الأداء
  if (renderTimeout) {
    clearTimeout(renderTimeout);
  }
  
  renderTimeout = setTimeout(() => performRender(barcodesToRender), 30);
}

// دالة الرندر الفعلية
function performRender(barcodesToRender) {
  // تحسين: تجنب إعادة الرندر إذا لم تتغير البيانات
  const currentData = JSON.stringify(barcodesToRender.map(b => ({ value: b.value, available: b.available })));
  if (currentData === lastRenderedData && barcodeListEl.children.length === barcodesToRender.length) {
    return;
  }
  lastRenderedData = currentData;
  
  // إظهار/إخفاء حالة القائمة الفارغة
  if (emptyState) {
    emptyState.style.display = barcodesToRender.length === 0 ? 'block' : 'none';
  }
  
  // استخدام DocumentFragment لتحسين الأداء
  const fragment = document.createDocumentFragment();
  
  // إنشاء العناصر في fragment لتحسين الأداء
  barcodesToRender.forEach((b) => {
    const realIndex = barcodes.findIndex(item => item.value === b.value);
    
    const li = document.createElement('li');
    li.className = `barcode-item ${!b.available ? 'unavailable' : ''}`;
    
    // استخدام template literals مع تحسين الأداء
    li.innerHTML = `
      <div class="code">${escapeHtml(b.value.length > 16 ? b.value.substring(0, 16) + '...' : b.value)}</div>
      <div class="controls-inline">
        <div class="status ${b.available ? '' : 'unavailable'}">
          ${b.available ? 'متوفر' : 'غير متوفر'}
        </div>
        <button class="item-menu" data-action="toggle" data-i="${realIndex}" title="تبديل الحالة">
          <i class="fa-solid fa-toggle-${b.available ? 'on' : 'off'}"></i>
        </button>
        <button class="item-menu" data-action="delete" data-i="${realIndex}" title="حذف">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    `;
    fragment.appendChild(li);
  });
  
  // تنظيف القائمة وإضافة جميع العناصر مرة واحدة
  barcodeListEl.innerHTML = '';
  barcodeListEl.appendChild(fragment);
}

// تحسين دالة escapeHtml للأداء الأفضل
const htmlEscapeMap = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;'
};
const htmlEscapeRegex = /[&<>"']/g;

function escapeHtml(s) {
  const str = s + '';
  return str.replace(htmlEscapeRegex, match => htmlEscapeMap[match]);
}

// تحسين دالة filterBarcodes مع debouncing وتحسينات إضافية
let filterTimeout = null;
let lastSearchTerm = '';
function filterBarcodes(searchTerm = '') {
  if (filterTimeout) {
    clearTimeout(filterTimeout);
  }
  
  filterTimeout = setTimeout(() => {
    const term = searchTerm.trim();
    
    // تجنب الفلترة المتكررة للنص نفسه
    if (term === lastSearchTerm) {
      return;
    }
    lastSearchTerm = term;
    
    if (!term) {
      filteredBarcodes = [...barcodes];
    } else {
      const lowerTerm = term.toLowerCase();
      // تحسين البحث باستخدام فلترة أكثر كفاءة
      filteredBarcodes = barcodes.filter(b => 
        b.value.toLowerCase().includes(lowerTerm)
      );
    }
    renderList();
  }, 150); // تقليل التأخير قليلاً لاستجابة أسرع
}

// البحث مع تحسين الأداء
if (searchInput) {
  searchInput.addEventListener('input', (e) => {
    filterBarcodes(e.target.value);
  });
}

// تحديث العرض الأولي
updateStats(true); // تحديث فوري للإحصائيات
filteredBarcodes = [...barcodes]; // تأكد من تحديث المصفوفة المفلترة
renderList(filteredBarcodes, true); // رندر فوري أولي

// List delegation - معالجة النقرات بكفاءة أكبر
if (barcodeListEl) {
  barcodeListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    
    const action = btn.dataset.action;
    const i = Number(btn.dataset.i);

    if (action === 'delete') {
      currentAction = 'delete';
      currentBarcodeIndex = i;
      showConfirmModal('⚠️ هل أنت متأكد أنك تريد حذف هذا الباركود؟');
      return;
    }

    if (action === 'toggle') {
      barcodes[i].available = !barcodes[i].available;
      save();
      
      // تحديث فوري للعرض
      filteredBarcodes = [...barcodes]; // إعادة تعيين المصفوفة المفلترة
      if (searchInput && searchInput.value.trim()) {
        filterBarcodes(searchInput.value); // إعادة تطبيق الفلتر إذا كان موجود
      } else {
        renderList(filteredBarcodes, true); // تحديث فوري
      }
      
      showToast('🔄 تم تغيير الحالة');
      return;
    }
  });
}

// معالجة نتيجة التأكيد
function handleConfirm(confirmed) {
  closeConfirmModal();

  if (confirmed) {
    if (currentAction === 'delete') {
      barcodes.splice(currentBarcodeIndex, 1);
      save();
      
      // تحديث فوري للعرض
      filteredBarcodes = [...barcodes];
      if (searchInput && searchInput.value.trim()) {
        filterBarcodes(searchInput.value);
      } else {
        renderList(filteredBarcodes, true); // تحديث فوري
      }
      
      showToast('🗑️ تم حذف الباركود');
    } else if (currentAction === 'clearAll') {
      if (barcodes.length > 0 || excelLoaded) {
        barcodes = [];
        filteredBarcodes = [];
        
        // مسح بيانات ملف Excel أيضاً
        validBarcodes.clear();
        excelLoaded = false;
        excelFileName = '';
        
        save();
        // مسح البيانات المحفوظة
        localStorage.removeItem('validBarcodes');
        localStorage.removeItem('excelLoaded');
        localStorage.removeItem('excelFileName');
        
        // تحديث عرض زر التحميل
        updateUploadButtonDisplay();
        
        renderList([], true); // تحديث فوري
        if (searchInput) searchInput.value = '';
        showToast('🗑️ تم حذف جميع الأكواد وبيانات ملف Excel');
      } else {
        showToast('لا توجد أكواد أو بيانات لمسحها');
      }
    } else if (currentAction === 'export') {
      exportCSV();
    }
  }

  currentAction = null;
  currentBarcodeIndex = null;
}

function showConfirmModal(message) {
  if (confirmMessage) confirmMessage.textContent = message;
  if (confirmModal) confirmModal.classList.remove('hidden');
}

function closeConfirmModal() {
  if (confirmModal) confirmModal.classList.add('hidden');
}

// إضافة مستمعي الأحداث
if (confirmYes) confirmYes.addEventListener('click', () => handleConfirm(true));
if (confirmNo) confirmNo.addEventListener('click', () => handleConfirm(false));
if (closeConfirm) closeConfirm.addEventListener('click', () => handleConfirm(false));

// دالة إضافة الباركود المحدثة مع التحقق من ملف Excel وتحديث فوري للعرض
function addBarcode(value) {
  value = (value + '').trim();
  
  // التحقق من أن القيمة تحتوي على أرقام فقط
  if (!/^[0-9]+$/.test(value)) {
    showToast('❌ الأرقام فقط مسموحة');
    return false;
  }
  
  // التحقق من طول الباركود
  if (value.length > 16) {
    showToast('❌ الباركود لا يجب أن يزيد عن 16 رقم');
    return false;
  }
  
  // التحقق من التكرار
  if (barcodes.some(b => b.value === value)) {
    showToast('⚠️ الباركود مكرر');
    return false;
  }
  
  // إذا لم يتم تحميل ملف Excel، السماح بالإضافة مع تحذير
  if (!excelLoaded) {
    barcodes.unshift({ value, available: true });
    save();
    
    // تحديث فوري للعرض
    filteredBarcodes = [...barcodes]; // إعادة تعيين المصفوفة المفلترة
    renderList(); // تحديث العرض فوراً
    updateStats(); // تحديث الإحصائيات فوراً
    
    showToast('✅ تم إضافة الباركود - لم يتم التحقق من قاعدة البيانات');
    return true;
  }
  
  // التحقق من صحة الباركود في ملف Excel
  if (!isValidBarcode(value)) {
    // باركود غير معرف - عرض رسالة وتشغيل الإشعار الصوتي
    showToast('❌ باركود غير معرف - غير موجود في قاعدة البيانات', 4000);
    
    // إظهار شعار التحذير على شاشة الكاميرا
    showRescanWarning();
    
    return false;
  }
  
  // الباركود موجود في قاعدة البيانات - إضافته تلقائياً
  barcodes.unshift({ value, available: true });
  save();
  
  // تحديث فوري للعرض
  filteredBarcodes = [...barcodes]; // إعادة تعيين المصفوفة المفلترة
  renderList(); // تحديث العرض فوراً
  updateStats(); // تحديث الإحصائيات فوراً
  
  showToast('✅ تم إضافة الباركود بنجاح - موجود في قاعدة البيانات');
  
  return true;
}

// Tabs مع تحسين إدارة الكاميرا
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    getElement(btn.dataset.tab).classList.add('active');
    
    if (btn.dataset.tab === 'cameraTab') {
      // تأخير قصير لضمان عرض التبويب قبل بدء الكاميرا
      setTimeout(() => startScanning(), 100);
    } else {
      stopScanning();
    }
  });
});

// Handle Scanned Result مع تحسين الصوت والتحديث الفوري
function handleScanned(raw) {
  if (!raw) return;
  
  const s = (raw + '').trim();
  if (!/^[0-9]+$/.test(s)) {
    showToast('⚠️ المسح يحتوي على رموز غير رقمية أو QR — مسموح أرقام فقط');
    return;
  }

  // تشغيل صوت المسح مع معالجة أفضل للأخطاء
  if (scanSound) {
    const playPromise = scanSound.play();
    if (playPromise !== undefined) {
      playPromise.catch(error => {
        console.warn("تعذر تشغيل صوت المسح:", error);
      });
    }
  }

  // إضافة الباركود مع ضمان التحديث الفوري
  if (addBarcode(s)) {
    // التأكد من التحديث الفوري للواجهة
    filteredBarcodes = [...barcodes];
    renderList(filteredBarcodes, true);
  }
}

// Start Camera and Scanning مع تحسينات
if (scanBtn) {
  scanBtn.addEventListener('click', startScanning);
}

async function startScanning() {
  if (!scannerModal || scanning) return;
  
  scannerModal.classList.remove('hidden');
  
  // التأكد من تفعيل تبويب الكاميرا
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  const cameraTab = document.querySelector('.tab[data-tab="cameraTab"]');
  const cameraContent = getElement('cameraTab');
  if (cameraTab) cameraTab.classList.add('active');
  if (cameraContent) cameraContent.classList.add('active');

  try {
    // تحسين إعدادات الكاميرا للأداء الأفضل
    const constraints = { 
      video: { 
        facingMode: { ideal: 'environment' },
        width: { ideal: 640 }, // تقليل الدقة لتحسين الأداء
        height: { ideal: 480 }
      }, 
      audio: false 
    };
    
    stream = await navigator.mediaDevices.getUserMedia(constraints);
    
    if (readerDiv) readerDiv.style.display = 'none';
    if (videoEl) {
      videoEl.style.display = '';
      videoEl.srcObject = stream;
      await videoEl.play();
    }
    
    track = stream.getVideoTracks()[0];

    if (useBarcodeDetector) {
      try {
        detector = new BarcodeDetector({ 
          formats: ['ean_13', 'ean_8', 'code_128', 'upc_e', 'upc_a'] 
        });
        scanning = true;
        scanLoop();
      } catch (err) {
        console.warn('BarcodeDetector init failed, fallback:', err);
        startHtml5QrFallback();
      }
    } else {
      startHtml5QrFallback();
    }
  } catch (err) {
    console.error('getUserMedia failed:', err);
    showToast('❌ الكاميرا غير مدعومة أو لم يتم السماح');
  }
}

// Stop Scanning مع تنظيف أفضل للموارد
async function stopScanning() {
  scanning = false;
  
  if (stream) {
    stream.getTracks().forEach(t => {
      t.stop();
      t.enabled = false;
    });
    stream = null;
    track = null;
  }
  
  if (html5QrCode) {
    try {
      await html5QrCode.stop();
    } catch (e) {
      console.warn('Error stopping HTML5QrCode:', e);
    }
    html5QrCode = null;
    if (readerDiv) readerDiv.innerHTML = '';
  }
  
  if (videoEl) {
    videoEl.pause();
    videoEl.srcObject = null;
  }
}

// Close Modal
if (closeScannerBtn) {
  closeScannerBtn.addEventListener('click', () => {
    if (scannerModal) scannerModal.classList.add('hidden');
    stopScanning();
  });
}

// Flash Toggle مع معالجة أفضل للأخطاء
if (flashBtn) {
  flashBtn.addEventListener('click', async () => {
    if (!track) {
      showToast('⚠️ الفلاش غير متاح');
      return;
    }
    
    const caps = track.getCapabilities();
    if (!caps.torch) {
      showToast('⚠️ الفلاش غير مدعوم');
      return;
    }
    
    torchOn = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: torchOn }] });
      showToast(torchOn ? '🔦 تم تشغيل الفلاش' : '🔦 تم إيقاف الفلاش');
    } catch (e) {
      console.error('torch error', e);
      showToast('⚠️ فشل تغيير الفلاش');
      torchOn = !torchOn; // استرجاع الحالة السابقة
    }
  });
}

// Add Barcode Manually مع تحسينات
function handleAddManual() {
  if (!manualInput) return;
  
  const v = (manualInput.value || '').trim();
  if (!v) {
    showToast('أدخل رقم الباركود');
    return;
  }
  
  if (addBarcode(v)) {
    manualInput.value = '';
    manualInput.focus();
    
    // التأكد من التحديث الفوري
    filteredBarcodes = [...barcodes];
    renderList(filteredBarcodes, true);
  }
}

if (addManualBtn) {
  addManualBtn.addEventListener('click', (e) => {
    e.preventDefault();
    handleAddManual();
  });
}

if (manualInput) {
  manualInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddManual();
    }
  });
}

// Export to WhatsApp with simple text message
function exportCSV() {
  if (!barcodes.length) {
    showToast('لا توجد بيانات للإرسال');
    return;
  }

  try {
    // إنشاء التاريخ والوقت بالعربية
    const now = new Date();
    const dateOptions = { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      weekday: 'long'
    };
    const timeOptions = { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true
    };
    
    const currentDate = now.toLocaleDateString('ar-SA', dateOptions);
    const currentTime = now.toLocaleTimeString('ar-SA', timeOptions);
    
    // إنشاء رسالة واتساب بسيطة مع التاريخ والوقت والأكواد فقط
    let message = `📅 ${currentDate}\n`;
    message += `🕐 ${currentTime}\n\n`;
    
    // إضافة الأكواد فقط (بدون إحصائيات أو ترقيم)
    barcodes.forEach((barcode) => {
      message += `${barcode.value}\n`;
    });
    
    // ترميز الرسالة للـ URL
    const encodedMessage = encodeURIComponent(message);
    
    // إظهار رسالة توضيحية
    showToast('📱 سيتم فتح واتساب مع قائمة الأكواد...', 1500);
    
    // فتح تطبيق واتساب مباشرة مع الرسالة
    const whatsappUrl = `whatsapp://send?text=${encodedMessage}`;
    
    try {
      window.location.href = whatsappUrl;
      showToast('✅ تم فتح تطبيق واتساب', 2000);
      
    } catch (error) {
      // في حالة فشل فتح التطبيق، محاولة النسخ للحافظة
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(message).then(() => {
          showToast('📋 تم نسخ قائمة الأكواد للحافظة. الصقها في واتساب', 4000);
        }).catch(() => {
          showToast('❌ فشل في نسخ النص. تأكد من أذونات المتصفح', 3000);
        });
      } else {
        showToast('❌ المتصفح لا يدعم النسخ التلقائي', 3000);
      }
    }

  } catch (error) {
    console.error('خطأ في إنشاء رسالة واتساب:', error);
    showToast('❌ حدث خطأ أثناء إنشاء الرسالة');
  }
}

if (exportBtn) {
  exportBtn.addEventListener('click', () => {
    currentAction = 'export';
    showConfirmModal('هل أنت متأكد أنك تريد إرسال قائمة الأكواد عبر واتساب؟');
  });
}

// Clear All
if (clearBtn) {
  clearBtn.addEventListener('click', () => {
    currentAction = 'clearAll';
    
    let confirmText = '⚠️ هل تريد حذف جميع الأكواد';
    if (excelLoaded) {
      confirmText += ' وبيانات ملف Excel المحفوظة';
    }
    confirmText += '؟\nهذا الإجراء لا يمكن التراجع عنه.';
    
    showConfirmModal(confirmText);
  });
}

// إغلاق المودال عند النقر خارجها
if (scannerModal) {
  scannerModal.addEventListener('click', (e) => {
    if (e.target === scannerModal) {
      scannerModal.classList.add('hidden');
      stopScanning();
    }
  });
}

// تحسين حلقة المسح للأداء الأفضل مع تحسينات إضافية
let scanLoopRunning = false;
async function scanLoop() {
  if (!scanning || !detector || !videoEl || scanLoopRunning) return;
  
  scanLoopRunning = true;
  
  try {
    // التحقق من جاهزية الفيديو قبل المعالجة
    if (videoEl.readyState !== videoEl.HAVE_ENOUGH_DATA) {
      scanLoopRunning = false;
      if (scanning) setTimeout(scanLoop, 100);
      return;
    }
    
    const results = await detector.detect(videoEl);
    if (results && results.length) {
      for (const r of results) {
        const fmt = (r.format || '').toString().toLowerCase();
        if (fmt.includes('qr')) {
          showToast('⚠️ QR غير مسموح');
          continue;
        }
        if (r.rawValue) {
          handleScanned(r.rawValue);
          // تأخير قصير بعد المسح الناجح لتجنب المسح المتكرر
          scanLoopRunning = false;
          if (scanning) setTimeout(scanLoop, 1500);
          return;
        }
      }
    }
  } catch (err) {
    console.error('detect error', err);
  }
  
  scanLoopRunning = false;
  
  // تقليل معدل المسح لتحسين الأداء على الهواتف البطيئة
  if (scanning) setTimeout(scanLoop, 600); // تحسين من 800ms إلى 600ms للاستجابة الأفضل
}

// HTML5QrCode Fallback مع تحسينات
async function startHtml5QrFallback() {
  try {
    if (readerDiv) readerDiv.style.display = '';
    if (videoEl) videoEl.style.display = 'none';
    
    const devices = await Html5Qrcode.getCameras();
    if (!devices || devices.length === 0) throw new Error('لا توجد كاميرات');
    
    const cam = devices.find(d => /back|rear|environment/i.test(d.label)) || devices[0];

    html5QrCode = new Html5Qrcode('reader');
    
    // تحسين إعدادات المسح للأداء الأفضل
    const config = { 
      fps: 8, // تقليل FPS من 10 إلى 8
      qrbox: 200, // تقليل حجم منطقة المسح قليلاً
      aspectRatio: 1.0
    };
    
    await html5QrCode.start(cam.id, config, (decodedText, result) => {
      let fmt = '';
      try {
        fmt = (result && result.result && result.result.format && result.result.formatName) || '';
      } catch (e) {
        fmt = '';
      }
      
      if (fmt.toLowerCase().includes('qr') || /qr/i.test(fmt)) {
        showToast('⚠️ QR غير مسموح');
        return;
      }
      
      handleScanned(decodedText);
    }, (err) => {
      // تجاهل أخطاء الإطارات المتكررة لتحسين الأداء
    });
    
  } catch (err) {
    console.error('html5-qrcode failed', err);
    showToast('❌ فشل تشغيل الماسح');
  }
}