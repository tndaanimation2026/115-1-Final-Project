/* 網站設定。只需要改這個檔案（以及 firestore.rules 裡的管理者 Email）。
   firebase 這幾個值不是密碼，放在公開網頁裡是正常的；真正的保護在 firestore.rules。 */
window.BOOK = {
  firebase: {
    apiKey: 'AIzaSyB0yX4ytZlTZfHV2wlzYLCQ2QVmTO9n78s',
    authDomain: 'final-project-cd79a.firebaseapp.com',
    projectId: 'final-project-cd79a',
    appId: '1:284992213668:web:750909c9af4061bf724c31'
  },
  admins: ['tndaanimation@gmail.com'],
  accountDomain: 'students.example.com'   // 同學帳號內部用的網域，不會寄信，不用改
};
