# 部署与交付说明

## 1. 部署拓扑

Suji 的应用和数据库运行在 FlyOS 业务主机，京东云只承担 Nginx、TLS、frp 和备份。

- FlyOS 应用目录为 /opt/suji
- FlyOS 应用监听 127.0.0.1:3102
- FlyOS MariaDB 监听 127.0.0.1:3306
- FlyOS Redis 监听 127.0.0.1:6379
- systemd 服务为 suji-api.service
- 京东云 frp 入口为 13103，映射到 FlyOS 3102
- 公网域名为 https://suji.chaoswon.club

京东云上的 /root/push/suji.sql.gz 和 /root/suji-backups/ 只作为备份与恢复材料。

## 2. 本地开发

    cp server/.env.example server/.env
    cd server
    npm ci
    npx prisma generate
    npx prisma migrate deploy
    npm run build
    npm run start:dev

本地开发必须使用隔离的 MySQL 和 Redis。npm run prisma:seed 只用于联调数据库，不得对生产库执行。

## 3. 正式发布

1. 在本地完成 server 构建、迁移检查和产物核对。
2. 通过严格主机密钥校验连接 FlyOS 业务主机。
3. 发布代码到 /opt/suji，保留服务器侧 .env。
4. 执行 npx prisma migrate deploy，不得用 prisma db push 替代正式迁移。
5. 检查数据库备份后再重启 suji-api.service。
6. 检查 FlyOS 本机 /api/health，再检查 https://suji.chaoswon.club/api/health。
7. 检查京东云 13103 frp 映射和公网返回状态。

生产发布前必须记录目标主机、数据库身份、备份路径、当前 release、服务状态和公网健康检查结果。

## 4. 自动发布

完成一次 SSH 公钥初始化后，日常发布使用：

    ./scripts/deploy.sh

脚本会清理旧编译产物、运行服务测试、打包 server、通过严格主机密钥校验上传到 FlyOS，并调用服务器侧受限 `suji-deploy` 入口。该入口只允许 `chaos` 执行固定发布路径，自动完成应用备份、依赖校验、Prisma 迁移、systemd 重启和本机健康检查。

依赖锁文件未变化时不会重复执行 `npm ci`。生产 `.env` 始终保留在服务器侧，不进入发布包。

## 5. 环境变量

- DATABASE_URL 指向 FlyOS 本机 MariaDB，生产数据库名称为 suji
- JWT_SECRET 使用服务器侧现有密钥
- 微信登录使用生产微信小程序凭据，不启用 mock 身份
- APP_BASE_URL 使用 https://suji.chaoswon.club
- REDIS_URL 指向 FlyOS 本机 Redis

不要把 .env、数据库口令、微信密钥或 JWT 密钥提交到仓库。

## 6. 回滚与恢复

- 应用回滚使用 FlyOS 上的上一个已验证 release 或代码快照。
- 数据库恢复先恢复到隔离数据库核对，再按确认后的窗口切换。
- 京东云备份恢复前校验 gzip 或 SQL 文件完整性。
- 不直接覆盖 FlyOS 当前生产数据库，不在边缘机上启动 Suji 服务替代 FlyOS。

## 7. 验收

    cd server
    npx prisma validate
    npm run build
    curl -fsS https://suji.chaoswon.club/api/health

业务接口还需要使用真实登录态验证身体记录、训练记录和用户资料流程。
