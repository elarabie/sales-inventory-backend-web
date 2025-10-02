const express = require('express');
const cors = require('cors');
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 5000;

// 🔧 ملف التخزين الدائم
const DATA_FILE = path.join(__dirname, 'data', 'database.json');
const USERS_FILE = path.join(__dirname, 'data', 'users.json');

// 🔧 تأكد من وجود مجلد data
const dataDir = path.dirname(DATA_FILE);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 🔧 دالة لتحميل البيانات من الملف
function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const fileData = fs.readFileSync(DATA_FILE, 'utf8');
      return JSON.parse(fileData);
    }
  } catch (error) {
    console.error('❌ خطأ في تحميل البيانات:', error);
  }
  
  // البيانات الافتراضية
  return {
    invoices: [],
    invoiceItems: [],
    stock: []
  };
}

// 🔧 دالة لتحميل المستخدمين
function loadUsers() {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const fileData = fs.readFileSync(USERS_FILE, 'utf8');
      return JSON.parse(fileData);
    }
  } catch (error) {
    console.error('❌ خطأ في تحميل المستخدمين:', error);
  }
  
  // 🔧 المستخدمين الافتراضيين
  const defaultUsers = [
    {
      id: 1,
      username: 'admin',
      password: bcrypt.hashSync('1234', 10),
      role: 'admin',
      name: 'مدير النظام',
      createdAt: new Date().toISOString()
    },
    {
      id: 2,
      username: 'viewer1',
      password: bcrypt.hashSync('view123', 10),
      role: 'viewer',
      name: 'مستخدم مشاهدة 1',
      createdAt: new Date().toISOString()
    },
    {
      id: 3,
      username: 'viewer2',
      password: bcrypt.hashSync('view456', 10),
      role: 'viewer',
      name: 'مستخدم مشاهدة 2',
      createdAt: new Date().toISOString()
    },
    {
      id: 4,
      username: 'sales',
      password: bcrypt.hashSync('sales789', 10),
      role: 'viewer',
      name: 'قسم المبيعات',
      createdAt: new Date().toISOString()
    }
  ];
  
  saveUsers(defaultUsers);
  return defaultUsers;
}

// 🔧 دالة لحفظ المستخدمين
function saveUsers(users) {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
    console.log('💾 تم حفظ المستخدمين بنجاح');
    return true;
  } catch (error) {
    console.error('❌ خطأ في حفظ المستخدمين:', error);
    return false;
  }
}

// 🔧 دالة لحفظ البيانات إلى الملف
function saveData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
    console.log('💾 تم حفظ البيانات بنجاح');
    return true;
  } catch (error) {
    console.error('❌ خطأ في حفظ البيانات:', error);
    return false;
  }
}

// 🔧 تحميل البيانات والمستخدمين عند بدء التشغيل
let sampleData = loadData();
let users = loadUsers();

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Content-Length', 'X-Requested-With']
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 🔧 Middleware للتحقق من المصادقة
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'الوصول مرفوض. يرجى تسجيل الدخول.' });
  }

  try {
    const user = users.find(u => u.id.toString() === token);
    if (!user) {
      return res.status(403).json({ error: 'رمز الدخول غير صالح.' });
    }
    req.user = user;
    next();
  } catch (error) {
    res.status(403).json({ error: 'رمز الدخول غير صالح.' });
  }
}

// 🔧 Middleware للتحقق من الصلاحيات
function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'غير مسموح. تحتاج صلاحيات مدير.' });
  }
  next();
}

// 🔧 Routes المصادقة
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'اسم المستخدم وكلمة المرور مطلوبان' });
  }

  const user = users.find(u => u.username === username);
  if (!user) {
    return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
  }

  const validPassword = bcrypt.compareSync(password, user.password);
  if (!validPassword) {
    return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
  }

  res.json({
    success: true,
    message: 'تم تسجيل الدخول بنجاح',
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role
    },
    token: user.id.toString()
  });
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
  res.json({
    success: true,
    user: {
      id: req.user.id,
      username: req.user.username,
      name: req.user.name,
      role: req.user.role
    }
  });
});

// 🔧 Routes إدارة المستخدمين (للمدير فقط)
app.get('/api/admin/users', authenticateToken, requireAdmin, (req, res) => {
  const usersList = users.map(user => ({
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt || 'غير معروف'
  }));
  
  res.json({
    success: true,
    users: usersList
  });
});

app.post('/api/admin/users', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { username, password, name, role = 'viewer' } = req.body;

    if (!username || !password || !name) {
      return res.status(400).json({
        success: false,
        error: 'جميع الحقول مطلوبة'
      });
    }

    // التحقق من عدم وجود مستخدم بنفس اسم المستخدم
    const existingUser = users.find(u => u.username === username);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: 'اسم المستخدم موجود مسبقاً'
      });
    }

    // إنشاء مستخدم جديد
    const newUser = {
      id: Math.max(...users.map(u => u.id)) + 1,
      username,
      password: bcrypt.hashSync(password, 10),
      name,
      role: role === 'admin' ? 'admin' : 'viewer',
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    saveUsers(users);

    res.json({
      success: true,
      message: 'تم إنشاء المستخدم بنجاح',
      user: {
        id: newUser.id,
        username: newUser.username,
        name: newUser.name,
        role: newUser.role,
        createdAt: newUser.createdAt
      }
    });

  } catch (error) {
    console.error('❌ خطأ في إنشاء المستخدم:', error);
    res.status(500).json({
      success: false,
      error: 'فشل في إنشاء المستخدم'
    });
  }
});

app.delete('/api/admin/users/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    // منع حذف المستخدم الحالي
    if (userId === req.user.id) {
      return res.status(400).json({
        success: false,
        error: 'لا يمكن حذف حسابك الخاص'
      });
    }

    // منع حذف المدير الوحيد
    const userToDelete = users.find(u => u.id === userId);
    if (userToDelete?.role === 'admin') {
      const adminUsers = users.filter(u => u.role === 'admin');
      if (adminUsers.length <= 1) {
        return res.status(400).json({
          success: false,
          error: 'لا يمكن حذف المدير الوحيد في النظام'
        });
      }
    }

    const userIndex = users.findIndex(u => u.id === userId);
    if (userIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'المستخدم غير موجود'
      });
    }

    const deletedUser = users.splice(userIndex, 1)[0];
    saveUsers(users);

    res.json({
      success: true,
      message: 'تم حذف المستخدم بنجاح',
      user: {
        id: deletedUser.id,
        username: deletedUser.username,
        name: deletedUser.name
      }
    });

  } catch (error) {
    console.error('❌ خطأ في حذف المستخدم:', error);
    res.status(500).json({
      success: false,
      error: 'فشل في حذف المستخدم'
    });
  }
});

app.put('/api/admin/users/:id/password', authenticateToken, requireAdmin, (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const { newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).json({
        success: false,
        error: 'كلمة المرور الجديدة مطلوبة'
      });
    }

    const user = users.find(u => u.id === userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'المستخدم غير موجود'
      });
    }

    user.password = bcrypt.hashSync(newPassword, 10);
    saveUsers(users);

    res.json({
      success: true,
      message: 'تم تحديث كلمة المرور بنجاح'
    });

  } catch (error) {
    console.error('❌ خطأ في تحديث كلمة المرور:', error);
    res.status(500).json({
      success: false,
      error: 'فشل في تحديث كلمة المرور'
    });
  }
});

// 🔧 Routes البيانات (تتطلب مصادقة)
app.get('/api/data', authenticateToken, (req, res) => {
  res.json({
    message: "مرحباً بك في نظام إدارة المخزون والفواتير",
    user: req.user.name,
    role: req.user.role,
    data: sampleData
  });
});

app.get('/api/invoices', authenticateToken, (req, res) => {
  const { invoice_no, customer } = req.query;
  
  let filteredInvoices = sampleData.invoices;
  
  if (invoice_no) {
    filteredInvoices = filteredInvoices.filter(inv => 
      String(inv.Invoice_No).includes(invoice_no)
    );
  }
  
  if (customer) {
    filteredInvoices = filteredInvoices.filter(inv =>
      inv.Customer_Name.toLowerCase().includes(customer.toLowerCase())
    );
  }
  
  res.json({
    invoices: filteredInvoices,
    invoiceItems: sampleData.invoiceItems,
    userRole: req.user.role
  });
});

app.get('/api/stock', authenticateToken, (req, res) => {
  const { item_code, item_name } = req.query;
  
  let filteredStock = sampleData.stock;
  
  if (item_code) {
    filteredStock = filteredStock.filter(item =>
      item.Item_Code.toLowerCase().includes(item_code.toLowerCase())
    );
  }
  
  if (item_name) {
    filteredStock = filteredStock.filter(item =>
      item.Item_Name.toLowerCase().includes(item_name.toLowerCase())
    );
  }
  
  res.json({
    stock: filteredStock,
    userRole: req.user.role
  });
});

app.get('/api/dashboard', authenticateToken, (req, res) => {
  const totalInvoices = sampleData.invoices.length;
  
  const totalSales = sampleData.invoiceItems.reduce((total, item) => {
    const invoice = sampleData.invoices.find(inv => inv.Invoice_No === item.Invoice_No);
    const discount = invoice ? invoice.Discount : 0;
    const itemTotal = item.Quantity * item.Unit_Price;
    const discountedTotal = itemTotal - (itemTotal * discount / 100);
    return total + discountedTotal;
  }, 0);
  
  const totalStockItems = sampleData.stock.length;
  
  res.json({
    totalInvoices,
    totalSales: Math.round(totalSales),
    totalStockItems,
    userRole: req.user.role
  });
});

// 🔧 Routes رفع الملفات (تتطلب صلاحيات مدير)
app.post('/api/upload/invoices', authenticateToken, requireAdmin, (req, res) => {
  try {
    console.log('📥 استلام طلب رفع فواتير من:', req.user.name);
    
    const { fileData } = req.body;
    
    if (!fileData) {
      return res.status(400).json({ 
        success: false, 
        error: 'لم يتم تقديم ملف' 
      });
    }

    if (!fileData.startsWith('data:')) {
      return res.status(400).json({
        success: false,
        error: 'تنسيق الملف غير صحيح'
      });
    }

    const base64Data = fileData.split(',')[1];
    if (!base64Data) {
      return res.status(400).json({
        success: false,
        error: 'بيانات الملف غير صالحة'
      });
    }

    const buffer = Buffer.from(base64Data, 'base64');
    
    try {
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      console.log('📊 أوراق الملف:', workbook.SheetNames);

      let newInvoices = [];
      let newInvoiceItems = [];

      // معالجة ورقة الفواتير
      if (workbook.Sheets['Invoices']) {
        const invoicesData = XLSX.utils.sheet_to_json(workbook.Sheets['Invoices']);
        console.log('📑 بيانات الفواتير المستوردة:', invoicesData);
        
        newInvoices = invoicesData.map(inv => ({
          Invoice_No: String(inv.Invoice_No || inv['رقم الفاتورة'] || inv['invoice_no'] || ''),
          Invoice_Date: String(inv.Invoice_Date || inv['التاريخ'] || inv['invoice_date'] || ''),
          Customer_Name: String(inv.Customer_Name || inv['اسم العميل'] || inv['customer_name'] || ''),
          Discount: Number(inv.Discount || inv['الخصم'] || inv['discount'] || 0)
        }));
      }

      // معالجة ورقة أصناف الفواتير
      if (workbook.Sheets['Invoice_Items']) {
        const itemsData = XLSX.utils.sheet_to_json(workbook.Sheets['Invoice_Items']);
        console.log('📦 بيانات الأصناف المستوردة:', itemsData);
        
        newInvoiceItems = itemsData.map(item => ({
          Invoice_No: String(item.Invoice_No || item['رقم الفاتورة'] || item['invoice_no'] || ''),
          Item_Name: String(item.Item_Name || item['اسم الصنف'] || item['item_name'] || ''),
          Quantity: Number(item.Quantity || item['الكمية'] || item['quantity'] || 0),
          Unit_Price: Number(item.Unit_Price || item['سعر الوحدة'] || item['unit_price'] || 0)
        }));
      }

      // إذا لم توجد ورقة Invoice_Items، ابحث في الأوراق الأخرى
      if (newInvoiceItems.length === 0) {
        console.log('🔍 البحث عن بيانات الأصناف في الأوراق الأخرى...');
        for (const sheetName of workbook.SheetNames) {
          if (sheetName.toLowerCase().includes('item') || sheetName.toLowerCase().includes('صنف')) {
            const itemsData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
            console.log(`📦 وجدت بيانات في ${sheetName}:`, itemsData);
            
            newInvoiceItems = itemsData.map(item => ({
              Invoice_No: String(item.Invoice_No || item['رقم الفاتورة'] || item['invoice_no'] || item['Invoice No'] || ''),
              Item_Name: String(item.Item_Name || item['اسم الصنف'] || item['item_name'] || item['Item Name'] || ''),
              Quantity: Number(item.Quantity || item['الكمية'] || item['quantity'] || 0),
              Unit_Price: Number(item.Unit_Price || item['سعر الوحدة'] || item['unit_price'] || item['Unit Price'] || 0)
            }));
            break;
          }
        }
      }

      // تحديث البيانات وحفظها
      if (newInvoices.length > 0) {
        sampleData.invoices = newInvoices;
      }
      
      if (newInvoiceItems.length > 0) {
        sampleData.invoiceItems = newInvoiceItems;
      }

      // حفظ البيانات إلى الملف
      const saveResult = saveData(sampleData);
      
      if (!saveResult) {
        return res.status(500).json({
          success: false,
          error: 'فشل في حفظ البيانات'
        });
      }

      console.log('✅ تم استيراد وحفظ البيانات بنجاح');
      
      res.json({ 
        success: true, 
        message: `تم استيراد ${sampleData.invoices.length} فاتورة و ${sampleData.invoiceItems.length} صنف بنجاح`,
        invoices: sampleData.invoices,
        invoiceItems: sampleData.invoiceItems
      });

    } catch (excelError) {
      console.error('❌ خطأ في معالجة ملف Excel:', excelError);
      return res.status(400).json({ 
        success: false, 
        error: 'ملف Excel غير صالح أو تالف: ' + excelError.message 
      });
    }

  } catch (error) {
    console.error('❌ خطأ في رفع الملف:', error);
    res.status(500).json({ 
      success: false, 
      error: 'فشل في استيراد البيانات: ' + error.message 
    });
  }
});

app.post('/api/upload/stock', authenticateToken, requireAdmin, (req, res) => {
  try {
    console.log('📥 استلام طلب رفع مخزون من:', req.user.name);
    
    const { fileData } = req.body;
    
    if (!fileData) {
      return res.status(400).json({ 
        success: false, 
        error: 'لم يتم تقديم ملف' 
      });
    }

    if (!fileData.startsWith('data:')) {
      return res.status(400).json({
        success: false,
        error: 'تنسيق الملف غير صحيح'
      });
    }

    const base64Data = fileData.split(',')[1];
    if (!base64Data) {
      return res.status(400).json({
        success: false,
        error: 'بيانات الملف غير صالحة'
      });
    }

    const buffer = Buffer.from(base64Data, 'base64');
    
    try {
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      console.log('📊 أوراق الملف:', workbook.SheetNames);

      const sheetName = workbook.SheetNames[0];
      const stockData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
      console.log('📦 بيانات المخزون:', stockData.length);
      
      const newStock = stockData.map(row => ({
        Item_Code: String(row.Item_Code || row['كود الصنف'] || row['Item Code'] || ''),
        Item_Name: String(row.Item_Name || row['اسم الصنف'] || row['Item Name'] || ''),
        Color: String(row.Color || row['اللون'] || ''),
        Supplier: String(row.Supplier || row['المورد'] || ''),
        Opening_Balance: Number(row.Opening_Balance || row['الرصيد الافتتاحي'] || row['Opening Balance'] || 0),
        Issued: Number(row.Issued || row['الصادر'] || row['Issued'] || 0),
        Closing_Balance: Number(row.Closing_Balance || row['الرصيد الختامي'] || row['Closing Balance'] || 0),
        Notes: String(row.Notes || row['ملاحظات'] || '')
      }));

      // تحديث البيانات وحفظها
      sampleData.stock = newStock;

      // حفظ البيانات إلى الملف
      const saveResult = saveData(sampleData);
      
      if (!saveResult) {
        return res.status(500).json({
          success: false,
          error: 'فشل في حفظ البيانات'
        });
      }

      console.log('✅ تم استيراد وحفظ المخزون بنجاح');
      
      res.json({ 
        success: true, 
        message: `تم استيراد ${newStock.length} صنف من المخزون بنجاح`,
        stock: sampleData.stock
      });

    } catch (excelError) {
      console.error('❌ خطأ في معالجة ملف Excel:', excelError);
      return res.status(400).json({ 
        success: false, 
        error: 'ملف Excel غير صالح أو تالف' 
      });
    }

  } catch (error) {
    console.error('❌ خطأ في رفع الملف:', error);
    res.status(500).json({ 
      success: false, 
      error: 'فشل في استيراد البيانات: ' + error.message 
    });
  }
});

// 🔧 Routes أخرى
app.get('/api/test-upload', authenticateToken, (req, res) => {
  res.json({ 
    message: 'خادم رفع الملفات يعمل بشكل صحيح',
    timestamp: new Date().toISOString(),
    user: req.user.name,
    role: req.user.role,
    canUpload: req.user.role === 'admin'
  });
});

app.get('/api/health', authenticateToken, (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'الخادم يعمل بشكل طبيعي',
    timestamp: new Date().toISOString(),
    user: req.user.name,
    role: req.user.role,
    dataRecords: {
      invoices: sampleData.invoices.length,
      invoiceItems: sampleData.invoiceItems.length,
      stock: sampleData.stock.length
    }
  });
});

app.get('/api/routes', (req, res) => {
  const routes = [
    'GET  /api/data',
    'GET  /api/invoices',
    'GET  /api/stock', 
    'GET  /api/dashboard',
    'GET  /api/health',
    'GET  /api/test-upload',
    'GET  /api/routes',
    'GET  /api/admin/users',
    'POST /api/auth/login',
    'GET  /api/auth/me',
    'POST /api/admin/users',
    'DELETE /api/admin/users/:id',
    'PUT  /api/admin/users/:id/password',
    'POST /api/upload/invoices',
    'POST /api/upload/stock'
  ];
  
  res.json({ 
    message: 'جميع routes النظام',
    routes: routes
  });
});

app.get('*', (req, res) => {
  res.json({ 
    message: 'Inventory Management System API',
    error: 'Route غير موجود',
    requestedUrl: req.url,
    availableEndpoints: {
      '/api/data': 'GET - جميع البيانات',
      '/api/invoices': 'GET - بيانات الفواتير مع إمكانية التصفية',
      '/api/stock': 'GET - بيانات المخزون مع إمكانية التصفية', 
      '/api/dashboard': 'GET - إحصائيات Dashboard',
      '/api/health': 'GET - حالة الخادم',
      '/api/upload/invoices': 'POST - رفع ملف فواتير',
      '/api/upload/stock': 'POST - رفع ملف مخزون',
      '/api/test-upload': 'GET - اختبار اتصال الرفع',
      '/api/routes': 'GET - جميع الـroutes النشطة',
      '/api/admin/users': 'GET - قائمة المستخدمين (للمدير)',
      '/api/auth/login': 'POST - تسجيل الدخول',
      '/api/auth/me': 'GET - بيانات المستخدم الحالي'
    }
  });
});

app.listen(PORT, () => {
  console.log(`🚀 الخادم يعمل على http://localhost:${PORT}`);
  console.log(`👥 نظام المستخدمين المتعددين مفعل`);
  console.log(`🔐 المستخدمين المتاحين:`);
  users.forEach(user => {
    console.log(`   👤 ${user.username} (${user.name}) - ${user.role}`);
  });
  console.log(`💾 التخزين الدائم مفعل`);
});