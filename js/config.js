/* 網站設定。只需要改這個檔案（以及 firestore.rules 裡的管理者 Email）。
   firebase 這幾個值不是密碼，放在公開網頁裡是正常的；真正的保護在 firestore.rules。 */
window.BOOK = {
  firebase: { apiKey: '', authDomain: '', projectId: '', appId: '' },
  admins: ['請改成管理者的Google帳號@gmail.com'],
  accountDomain: 'students.example.com'   // 帳號內部用的網域，不會寄信，不用改
};
