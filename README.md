# 塑迹技术骨架

本项目包含微信小程序端、NestJS 服务端和 Prisma/MariaDB 数据模型。服务端代码以京东云历史部署副本为基线，正式运行在 FlyOS 业务主机。

## 目录

- server：NestJS 服务端，负责登录、用户资料、身体记录、训练记录和健康检查
- server/prisma：数据模型、迁移和种子数据
- miniapp：Taro 小程序端，当前客户端代码单独保留，需按服务端接口验收
- docs：架构和部署说明

## 本地开发

    cp server/.env.example server/.env
    cd server
    npm ci
    npx prisma generate
    npx prisma migrate deploy
    npm run start:dev

本地开发使用隔离的 MySQL 和 Redis。联调数据库可以执行 npm run prisma:seed，生产数据库不得执行种子脚本。

小程序构建命令如下。

    cd miniapp
    npm install
    npm run build:weapp

## 部署拓扑

- FlyOS 应用目录为 /opt/suji
- FlyOS 服务为 suji-api.service
- FlyOS 应用端口为 3102
- FlyOS MariaDB 运行在 127.0.0.1:3306
- 京东云 frp 将 13103 映射到 FlyOS 3102
- 公网入口为 https://suji.chaoswon.club

部署细节见 docs/deployment.md。数据库和服务保留在 FlyOS，京东云保存历史代码和备份材料。
完成一次 SSH 公钥初始化后，日常发布使用 `./scripts/deploy.sh`，不再输入 SSH 密码。

## 服务端基线

- 微信登录和手机号绑定
- 用户资料和阶段目标
- 身体记录
- 训练记录、动作和组次
- Prisma 版本化 migrations
- 健康检查接口

生产环境使用真实微信登录、HTTPS 公网地址，并在迁移前完成数据库备份和目标身份核对。

## 后续工作

- 以当前 migrations 为基础补充接口自动化测试
- 完成小程序页面与当前服务端接口的兼容验收
- 补充对象存储、审计日志和监控告警
