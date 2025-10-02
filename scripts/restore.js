const fs = require('fs');
const path = require('path');

function restoreData(backupFileName = null) {
  try {
    const backupDir = path.join(__dirname, '../backups');
    
    if (!fs.existsSync(backupDir)) {
      console.log('❌ مجلد النسخ الاحتياطية غير موجود');
      return;
    }

    let backupFile;
    if (backupFileName) {
      backupFile = path.join(backupDir, backupFileName);
      if (!fs.existsSync(backupFile)) {
        console.log('❌ ملف النسخة الاحتياطية غير موجود:', backupFileName);
        return;
      }
    } else {
      // استخدام أحدث نسخة
      const files = fs.readdirSync(backupDir)
        .filter(file => file.startsWith('backup-') && file.endsWith('.json'))
        .map(file => ({
          name: file,
          time: fs.statSync(path.join(backupDir, file)).mtime.getTime()
        }))
        .sort((a, b) => b.time - a.time)
        .map(file => file.name);
      
      if (files.length === 0) {
        console.log('❌ لا توجد نسخ احتياطية');
        return;
      }
      
      backupFile = path.join(backupDir, files[0]);
    }

    const backupData = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
    
    // استعادة البيانات
    const dataPath = path.join(__dirname, '../data/database.json');
    const usersPath = path.join(__dirname, '../data/users.json');
    
    fs.writeFileSync(dataPath, JSON.stringify(backupData.data, null, 2));
    fs.writeFileSync(usersPath, JSON.stringify(backupData.users, null, 2));
    
    console.log('✅ تم استعادة البيانات بنجاح من:', backupFile);
    console.log('📊 إحصائيات البيانات المستعادة:');
    console.log('   - الفواتير:', backupData.statistics.invoices);
    console.log('   - أصناف الفواتير:', backupData.statistics.invoiceItems);
    console.log('   - أصناف المخزون:', backupData.statistics.stock);
    console.log('   - المستخدمين:', backupData.statistics.users);
    console.log('   - تاريخ النسخة:', backupData.timestamp);
    
  } catch (error) {
    console.error('❌ خطأ في استعادة البيانات:', error);
  }
}

// إذا تم تشغيل الملف مباشرة
if (require.main === module) {
  const backupFile = process.argv[2] || null;
  restoreData(backupFile);
}

module.exports = restoreData;