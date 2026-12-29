# Little Red Riding Hood｜115-1 影視動畫 期末展演

3D 故事書網站。同學用姓名和電話後四碼登入交件，送出後作品會直接出現在書裡。

| 頁面 | 給誰 | 用途 |
|---|---|---|
| `index.html` | 所有人 | 故事書 |
| `submit.html` | 同學 | 登入、交件、修改 |
| `admin.html` | 老師 | 建帳號、修改、拿下、排序、匯出 |

網站檔案放在 GitHub Pages，帳號和作品放在 Firebase 的免費方案（Spark，不用綁信用卡）。Firebase 後台的選單名稱偶爾會改，找不到時用後台上方的搜尋。

## 第一次設定

### 第 1 步　建立 Firebase 專案
用管理者的 Google 帳號登入 <https://console.firebase.google.com>，按「新增專案」。Google Analytics 可以關掉。維持免費的 Spark 方案，不要升級。

### 第 2 步　取得網站設定值
專案首頁按網頁圖示 `</>`，幫網站取個名字後註冊（不用勾 Firebase Hosting）。畫面會出現一段 `firebaseConfig`，把其中 `apiKey`、`authDomain`、`projectId`、`appId` 四個值填進 `js/config.js`。

同一個檔案裡的 `admins` 改成管理者的 Google 帳號（全部小寫），可以放好幾個：

    admins: ['aaa@gmail.com', 'bbb@gmail.com'],

這四個值不是密碼，公開沒有關係。

### 第 3 步　開啟登入方式
後台左側「Security」→「Authentication」→「Sign-in method」，開啟兩種：
- **Google**（管理者用）
- **電子郵件／密碼**（同學用；「電子郵件連結」不用開）

### 第 4 步　建立資料庫並貼上規則
1. 左側「Databases & Storage」→「Firestore」→「Create database」。
2. 版本選 **Standard**，資料庫 ID 維持 `(default)`，地區選 `asia-east1`（台灣），模式選 **正式版／Production mode**。
3. 打開 `firestore.rules`，把 `adminEmails()` 裡的 Email 改成和 `js/config.js` **完全一樣**。
4. 到 Firestore 的「規則／Rules」分頁，刪掉原本的內容，貼上整份 `firestore.rules`，按「發布」。

這一步決定誰能看、誰能改，**一定要做**。

### 第 5 步　把網站放上 GitHub
1. 在辦公室的 GitHub 建一個公開 repo，把這個資料夾**裡面**的所有檔案上傳到最外層。
2. repo 的「Settings」→「Pages」，Source 選「Deploy from a branch」，Branch 選 `main`、資料夾選 `/ (root)`，按 Save。
3. 等一兩分鐘，網址會是 `https://帳號.github.io/repo名稱/`。

### 第 6 步　允許這個網址登入
Firebase「Authentication」→「Settings」→「Authorized domains」→「Add domain」，填 `帳號.github.io`（不用 https，也不用後面的 repo 名稱）。

### 第 7 步　建立同學帳號
1. 打開 `網址/admin.html`，用管理者的 Google 帳號登入。
2. 按「新增帳號」，貼上全班名單，一行一位：`王小明,0912345678`。電話貼整支或後四碼都可以，只會存後四碼。同名同姓的，請在其中一位後面加字區別。
3. 把 `網址/submit.html` 給同學，請他們用姓名和電話後四碼登入。

名單檔不要上傳到 GitHub。要改電話後四碼或刪除帳號，在管理頁那位同學旁按「帳號」。

四碼不難猜，所以收件結束後請按「截止收件」，避免有人冒用別人的名字改作品。

## 正式開放前，先檢查這幾項
規則如果貼錯，資料可能外流或被改，所以請用一個測試帳號試一次：

1. 沒登入時打開故事書，看得到作品，但沒有任何修改或刪除的地方。
2. 用測試帳號交一件作品，重新整理故事書就會出現。在管理頁把它拿下後，書裡就看不到。
3. 用**不是管理者**的 Google 帳號登入 `admin.html`，會被擋下來。
4. 按「截止收件」後，同學無法再送出。
5. 在 Firestore 的「規則」分頁打開「Rules Playground」，不勾登入，對 `/removed/test`、`/secrets/test`、`/roster/test` 各做一次 `get`，三個都要是**拒絕**；再對 `/works/test` 做一次 `create`，也要是**拒絕**。

## 收件期間
- 同學一送出，作品就公開，重新整理故事書就看得到。同學再改再送，書裡也會直接更新。
- 老師可以在管理頁按「查看」改字、改版面，或「從書裡拿下」並留原因。拿下的作品可以放回去，同學也可以改好再送出。
- 新作品會排在書的最後面。
- 書裡的順序用管理頁的 ↑ ↓ 調整。

## 展出前：固定成展出版
展出時建議不要依賴資料庫，書會開得比較快，也不受免費流量限制。

1. 管理頁按「截止收件」，再按「匯出展出版」，得到 `exhibition.zip`。
2. 解壓縮，把 `works.json` 和 `images` 資料夾上傳到 GitHub，取代原本的。
3. 重新整理網站。書會直接讀這些檔案，「上傳」按鈕也會消失。

`exhibition.zip` 也是作品備份。想改回收件狀態，把 `works.json` 的內容改回 `[]` 即可。

## 圖片大小
同學選圖後，網頁會自動縮到長邊最多 2000 像素、1 MB 以內。這樣網頁顯示很清楚，但不適合大圖印刷；要印刷請另外向同學收原檔。
