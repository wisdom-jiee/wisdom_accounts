# Account 个人账本

基于 React、TypeScript 和 SQLite 的本地记账应用，支持批量录入收入、支出和转账，以及查看、编辑、删除、备份和复盘记录。

## 启动

需要 Node.js 22.13 或更新版本。首次使用时，在项目目录安装依赖：

```powershell
npm install
```

运行 `npm start` 会先构建 React 前端，然后启动本地服务。浏览器打开 http://127.0.0.1:3000，按 Ctrl+C 停止服务。

Windows 也可双击 `start.bat`。此脚本会强制结束所有正在监听 3000 端口的进程，再构建并启动本项目；其他服务和未保存状态可能因此中断。可通过 `PORT` 修改直接启动时的端口，通过 `ACCOUNT_DATA_DIR` 修改数据库目录。

数据库自动创建在 `data/accounts.sqlite`，金额以整数分保存。数据目录已加入 `.gitignore`，请勿将个人账本推送到 Git。服务只监听本机，不提供登录或远程访问功能。

## 备份与迁移

页面的「备份数据」可导出 JSON。升级前端不会更改数据库。更换电脑前请导出备份；服务端保留恢复接口，恢复会替换现有账单。

## 验证

```powershell
npm run build
npm test
```

前端源代码位于 `src/`，后端和 SQLite 接口位于 `server.js`。构建产物位于 `dist/`，不提交到 Git。
