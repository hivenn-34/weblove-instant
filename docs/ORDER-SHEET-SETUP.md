# Catat Order ke Google Sheet (LoveKu Studio)

Fitur **Catat Order** menyimpan data order di Studio (lokal di perangkat) dan
bisa mengirimnya ke **Google Sheet online** lewat Google Apps Script.

> Aman: tidak ada API key di dalam kode/website. URL Apps Script disimpan hanya
> di perangkat owner (localStorage), tidak ikut ke repo maupun website pelanggan.

## Setup (sekali saja)

1. Buat **Google Sheet** baru di akun Google-mu.
2. Menu **Extensions → Apps Script**.
3. Hapus isi default, tempel kode di bawah, lalu **Save**.
4. **Deploy → New deployment → Web app**
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
5. Salin **Web app URL** (diakhiri `/exec`).
6. Buka **Studio → Settings → Google Sheet**, tempel URL, klik **Simpan**.

## Kode Apps Script

```javascript
function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Orders') || ss.insertSheet('Orders');
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Tanggal','Order ID','Nama Pembeli','Template','URL Netlify','Akun','Status','Catatan']);
  }
  var d = JSON.parse(e.postData.contents);
  sheet.appendRow([d.date||'', d.orderId||'', d.buyerName||'', d.templateId||'',
                   d.netlifyUrl||'', d.account||'', d.status||'', d.notes||'']);
  return ContentService.createTextOutput('ok');
}
```

## Cara pakai

- Setiap **Generate Website** sukses → order otomatis tercatat (status *Selesai*).
  Tinggal lengkapi **URL Netlify** + **Akun** di tab **Catat Order**.
- Atau klik **+ Tambah Order** untuk catat manual.
- Klik **☁ Kirim ke Sheet** per order untuk menambah satu baris ke Google Sheet.

## Catatan teknis

- Pengiriman pakai `fetch(..., { mode: 'no-cors' })`, jadi respons bersifat opaque
  (sukses bersifat optimistik). **Sumber kebenaran tetap data lokal** di Studio;
  Google Sheet = salinan online untuk rekap.
- Kalau URL belum diatur, order tetap aman tersimpan lokal.
