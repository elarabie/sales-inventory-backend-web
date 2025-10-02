const fs = require('fs');
const path = require('path');

function backupData() {
  try {
    const dataPath = path.join(__dirname, '../data/database.json');
    const usersPath = path.join(__dirname, '../data/users.json');
    
    if (!fs.existsSync(dataPath) || !fs.existsSync(usersPath)) {
      console.log('❌ ملفات البيانات غير موجودة');
      return;
    }

    const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    const users = JSON.parse(fs.readFileSync(usersPath, 'utf8'));
    
    const backupDir = path.join(__dirname, '../backups');
    
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupDir, `backup-${timestamp}.json`);
    
    const backupData = {
      timestamp: new Date().toISOString(),
      data: data,
      users: users,
      statistics: {
        invoices: data.invoices.length,
        invoiceItems: data.invoiceItems.length,
        stock: data.stock.length,
        users: users.length
      }
    };
    
    fs.writeFileSync(backupFile, JSON.stringify(backupData, null, 2));
    console.log('✅ تم إنشاء نسخة احتياطية:', backupFile);
    
    // حذف النسخ القديمة (احتفظ بآخر 5 نسخ)
    const files = fs.readdirSync(backupDir)
      .filter(file => file.startsWith('backup-') && file.endsWith('.json'))
      .map(file => ({
        name: file,
        time: fs.statSync(path.join(backupDir, file)).mtime.getTime()
      }))
      .sort((a, b) => b.time - a.time)
      .map(file => file.name);
    
    if (files.length > 5) {
      const filesToDelete = files.slice(5);
      filesToDelete.forEach(file => {
        fs.unlinkSync(path.join(backupDir, file));
        console.log('🗑️ تم حذف النسخة القديمة:', file);
      });
    }
    
  } catch (error) {
    console.error('❌ خطأ في إنشاء النسخة الاحتياطية:', error);
  }
}

// إذا تم تشغيل الملف مباشرة
if (require.main === module) {
  backupData();
}

module.exports = backupData;