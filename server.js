require('dotenv').config();


require('dotenv').config();

// --- 黑匣子 Part 1: 添加全局错误捕获器 ---
// 这个监听器会捕获所有被遗漏的、未处理的异步错误
process.on('unhandledRejection', (reason, promise) => {
  console.error('!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!');
  console.error('!!! FATAL: 未捕获的异步错误 (Unhandled Rejection) !!!');
  console.error('!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!');
  console.error('错误原因 (Reason):', reason);
});

// 这个监听器会捕获所有同步代码中的错误
process.on('uncaughtException', (error) => {
  console.error('!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!');
  console.error('!!! FATAL: 未捕获的同步错误 (Uncaught Exception) !!!');
  console.error('!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!');
  console.error('错误详情 (Error):', error);
  process.exit(1); // 发生同步错误后，推荐退出进程
});
// --- 黑匣子 Part 1 结束 ---


// --- 黑匣子 Part 2: 检查环境变量 ---
//console.log('--- 正在检查 .env 文件加载情况 ---');
//console.log(`NODE_ENV: ${process.env.NODE_ENV}`);
//console.log(`DB_HOST: ${process.env.DB_HOST}`);
//console.log(`DB_USER: ${process.env.DB_USER}`);
// 为安全起见，我们不直接打印密码，只确认它是否存在
//console.log(`DB_PASSWORD: ${process.env.DB_PASSWORD ? '****** (存在)' : 'undefined (不存在!)'}`);
//console.log(`DB_DATABASE: ${process.env.DB_DATABASE}`);
//console.log('------------------------------------');
// --- 黑匣子 Part 2 结束 ---


// 您的原始代码从这里开始
//const express = require('express');
//const cors = require('cors');
// ... etc





const express = require('express');
const axios = require('axios');
const crypto = require('crypto');
const mysql = require('mysql2/promise');
const cors = require('cors');
const puppeteer = require('puppeteer');
const ejs = require('ejs');
const fs = require('fs');
//const FormData = require('form-data'); 
const https = require('https');
//const { Readable } = require('stream'); 


const app = express();

// --- 中间件设置 ---
app.use(cors());
app.use(express.json());

// 1. 在文件顶部附近，准备一份模拟的用户数据
const mockTokenData = {
    code: 0,
    message: "成功",
    data: {
        access_token: "MOCK_ACCESS_TOKEN_FOR_TESTING_12345",
        un: "test_user_01", // 模拟的用户名
        dis: "测试用户", // 模拟的显示名称
        create_time: 1665432109,
        create_time_display: "2025-10-10 10:10:10",
        expires_time: 1665435709,
        expires_time_display: "2025-10-10 11:11:49"
    }
};
// 2. 创建一个模拟函数，它不访问网络，直接返回假数据
async function getMockTokenData(ticket) {
    console.log(" MOCK MODE : 正在使用模拟数据，跳过对iLab-X的真实请求。");
    console.log(` MOCK MODE : 收到的虚拟 ticket 是: ${ticket}`);
    // 直接返回我们预设的模拟数据
    return mockTokenData.data;
}

// --- 数据库连接池 ---
const dbPool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// --- 【新增的最终诊断代码】 ---
// 创建一个立即执行的异步函数(IIFE)来测试数据库连接
(async () => {
    let connection;
    try {
        console.log('正在尝试从连接池获取一个数据库连接...');
        connection = await dbPool.getConnection();
        console.log('[成功] 数据库连接成功！可以正常访问。');
        // 连接成功后，必须释放它，以便其他部分的代码可以使用
        connection.release();
    } catch (error) {
        console.error('!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!');
        console.error('!!! 数据库连接失败 - 这是导致程序退出的根本原因 !!!');
        console.error('!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!');
        console.error('错误详情:', error);
        // 连接失败后，让进程异常退出，以便PM2记录错误
        process.exit(1); 
    }
})();
// --- 结束 ---


// --- 业务函数 (保持不变) ---



// --- 请用这个【最终修正版】的 getTokenFromILabX 函数，完整替换旧版本 ---
async function getTokenFromILabX(ticketFromUrl) {
    // 开发模式的判断逻辑保持不变
    if (process.env.NODE_ENV === 'development') {
        return getMockTokenData(ticketFromUrl);
    }

    // URL和签名计算的逻辑保持不变
    const appid = process.env.APPID || "107927";
    const secret = process.env.ILAB_X_SECRET;
    const baseUrl = 'https://www.ilab-x.com/open/api/v2/token';

    if (!secret) {
        console.error("严重错误: 环境变量 ILAB_X_SECRET 未配置!");
        throw new Error("服务器内部配置错误，无法完成授权。");
    }
    if (!ticketFromUrl) {
        throw new Error("参数错误: ticket缺失。");
    }

    const decodedTicket = decodeURIComponent(ticketFromUrl);
    const stringToSign = `${decodedTicket}${appid}${secret}`;
    const signature = crypto.createHash('md5').update(stringToSign).digest('hex').toUpperCase();
    
    const params = new URLSearchParams();
    params.append('ticket', decodedTicket);
    params.append('appid', appid);
    params.append('signature', signature);
    const finalUrl = `${baseUrl}?${params.toString()}`;

    try {
        const response = await axios.get(finalUrl, {
            timeout: 10000
        });
        const responseData = response.data;

        // 【核心修正点】
        if (!responseData) {
            throw new Error("iLab-X API 返回了空的响应体。");
        }
        
        // 判断code是否为0
        if (responseData.code === 0) {
            // 直接返回整个响应对象，因为 access_token 等字段都在顶层
            return responseData; 
        } else {
            // 如果code不为0，则按业务错误处理
            const errorMessage = `iLab-X API返回业务错误, Code: ${responseData.code || 'N/A'}, Message: ${responseData.message || '无详细信息'}`;
            console.error(errorMessage, "收到的完整响应体:", JSON.stringify(responseData)); 
            throw new Error(errorMessage);
        }

    } catch (error) {
        // 以下的 catch 逻辑保持不变
        if (error.response) {
            console.error(`API服务器错误: Status ${error.response.status}`, error.response.data);
            throw new Error(`授权服务返回错误 (Status: ${error.response.status})`);
        } else if (error.request) {
            console.error("API服务器无响应:", error.message);
            throw new Error("无法连接到授权服务，请检查网络或确认服务是否可用。");
        } else {
            throw error;
        }
    }
}




async function saveTokenDataToDB(tokenData, originId) {
    // ... 此函数内容无需修改 ...
    const sql = `
        INSERT INTO token_info (
            originId, access_token, username, display_name,
            create_time, create_time_display, expires_time, expires_time_display
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            access_token = VALUES(access_token),
            expires_time = VALUES(expires_time),
            expires_time_display = VALUES(expires_time_display),
            display_name = VALUES(display_name);
    `;
    const values = [
        originId,
        tokenData.access_token,
        tokenData.un,
        tokenData.dis,
        tokenData.create_time,
        tokenData.create_time_display,
        tokenData.expires_time,
        tokenData.expires_time_display
    ];
    try {
        
		console.log("即将存入数据库的Token数据:", JSON.stringify(tokenData, null, 2));
		
		console.log("准备将数据写入MySQL...");
		
        const [results] = await dbPool.execute(sql, values);
        console.log("数据成功写入MySQL!", { affectedRows: results.affectedRows });
        return results;
    } catch (error) {
        console.error("写入MySQL数据库时发生错误:", error);
        throw new Error("数据库操作失败。");
    }
}

/**
 * 校验并校准从Unity发送的单个步骤数据。
 * 只提取并信任 seq, originId, timeUsed, score 四个字段。
 * @param {object} stepData - 从Unity接收到的步骤对象 (req.body)
 * @returns {{isValid: boolean, errors: string[], calibratedData: object|null}}
 */
function validateAndCalibrateStepData(stepData) {
    const errors = [];
    
    // 1. 检查核心字段是否存在
    if (stepData.seq === undefined) errors.push("必需字段 'seq' 缺失。");
    if (!stepData.originId) errors.push("必需字段 'originId' 缺失或为空。");
    if (stepData.timeUsed === undefined) errors.push("必需字段 'timeUsed' 缺失。");
    if (stepData.score === undefined) errors.push("必需字段 'score' 缺失。");

    // 如果关键字段缺失，直接返回
    if (errors.length > 0) {
        return { isValid: false, errors, calibratedData: null };
    }

    // 2. 检查数据类型和基本范围
    const seq = parseInt(stepData.seq, 10);
    if (isNaN(seq) || seq <= 0) {
        errors.push(`'seq' 必须是一个大于0的整数，收到了: ${stepData.seq}`);
    }

    const originId = String(stepData.originId);
    if (originId.trim() === '') {
        errors.push("'originId' 不能为空字符串。");
    }
    
    const timeUsed = parseFloat(stepData.timeUsed);
    if (isNaN(timeUsed)) {
        errors.push(`'timeUsed' 必须是一个数字，收到了: ${stepData.timeUsed}`);
    }

    const score = parseFloat(stepData.score);
    if (isNaN(score) || score < 0) {
        errors.push(`'score' 必须是一个非负数，收到了: ${stepData.score}`);
    }

    // 如果有任何校验错误，返回
    if (errors.length > 0) {
        return { isValid: false, errors, calibratedData: null };
    }

    // 3. 校准并构建只包含有效数据的对象
    const calibratedData = {
        seq: seq,
        originId: originId,
        // 校准 timeUsed，确保其为非负整数
        timeUsed: Math.abs(Math.round(timeUsed)),
        score: score
    };

    return {
        isValid: true,
        errors: [],
        calibratedData: calibratedData
    };
}

// --- 新增：用于将单个步骤数据存入/更新数据库的函数 ---
async function saveStepData(stepDataWithTime, connection) {
    // 1. 从模板表查询 maxScore
    const templateSql = "SELECT maxScore FROM experiment_step_templates WHERE seq = ? AND template_id = 'BDS_V1'";
    const [rows] = await connection.execute(templateSql, [stepDataWithTime.seq]);
    
    if (rows.length === 0) {
        throw new Error(`在模板表中未找到 seq 为 ${stepDataWithTime.seq} 的步骤。`);
    }
    const maxScore = rows[0].maxScore;

    // 2. 根据 maxScore 计算 evaluation
    let evaluation = '差';
    if (maxScore > 0) {
        const ratio = stepDataWithTime.score / maxScore;
        if (ratio >= 0.9) evaluation = "优";
        else if (ratio >= 0.8) evaluation = "良";
        else if (ratio >= 0.6) evaluation = "中";
    }
    
    // 3. 准备并执行写入/更新操作
    const upsertSql = `
        INSERT INTO experiment_steps (
            experiment_originId, seq, score, timeUsed, evaluation,
            startTime, endTime, repeatCount
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)
        ON DUPLICATE KEY UPDATE
            score = VALUES(score),
            timeUsed = VALUES(timeUsed),
            evaluation = VALUES(evaluation),
            startTime = VALUES(startTime),
            endTime = VALUES(endTime),
            repeatCount = repeatCount + 1;
    `;
    
    const values = [
        stepDataWithTime.originId,
        stepDataWithTime.seq,
        stepDataWithTime.score,
        stepDataWithTime.timeUsed,
        evaluation,
        stepDataWithTime.startTime, // 使用预先计算好的startTime
        stepDataWithTime.endTime    // 使用预先计算好的endTime
    ];
    
    await connection.execute(upsertSql, values);
    console.log(`(事务中) 步骤 ${stepDataWithTime.seq} (originId: ${stepDataWithTime.originId}) 的数据已准备好写入/更新。`);
}


// --- 新增：用于构建最终实验报告的核心逻辑函数 ---
async function buildFinalReport(originId, dbPool) {
    let connection;
    try {
        connection = await dbPool.getConnection();

        // --- 并发执行三个数据库查询 ---
        const [
            // 查询1: 获取用户信息
            [[userInfo]], // 使用解构赋值直接获取第一行
            // 查询2: 获取实验模板信息
            [[templateInfo]],
            // 查询3: 获取所有步骤的合并数据 (用户结果 + 步骤模板)
            [stepsData]
        ] = await Promise.all([
            connection.execute('SELECT username as un, display_name as dis FROM token_info WHERE originId = ?', [originId]),
            connection.execute("SELECT title, appid FROM experiment_templates WHERE template_id = 'BDS_V1'"),
            connection.execute(
                `SELECT
                    r.seq, r.startTime, r.endTime, r.timeUsed, r.score, r.repeatCount, r.evaluation,
                    t.title, t.expectTime, t.maxScore, t.scoringModel, t.remarks
                FROM
                    experiment_steps AS r
                JOIN
                    experiment_step_templates AS t ON r.seq = t.seq
                WHERE
                    r.experiment_originId = ? AND t.template_id = 'BDS_V1'
                ORDER BY
                    r.seq ASC`,
                [originId]
            )
        ]);

        if (!userInfo || stepsData.length === 0) {
            throw new Error(`未找到与 originId: ${originId} 相关的完整实验数据。`);
        }

        // --- 数据组装 ---

        // 1. 组装 steps 数组
        const steps = stepsData.map(step => ({
            seq: step.seq,
            //originId: originId, // 在每个step中也加入originId
            title: step.title,
            startTime: step.startTime,
            endTime: step.endTime,
            timeUsed: step.timeUsed,
            expectTime: step.expectTime,
            maxScore: step.maxScore,
            score: step.score,
            repeatCount: step.repeatCount,
            evaluation: step.evaluation,
            scoringModel: step.scoringModel,
            remarks: step.remarks,
            ext_data: null // 根据格式要求，添加null字段
        }));

        // 2. 计算顶层汇总数据
        const totalScore = steps.reduce((sum, step) => sum + step.score, 0);
        const overallStartTime = Math.min(...steps.map(s => s.startTime));
        const overallEndTime = Math.max(...steps.map(s => s.endTime));
        const overallTimeUsed = Math.round((overallEndTime - overallStartTime) / 1000);
        
        // 3. 构建最终的报告对象
        const finalReport = {
            username: userInfo.un,
            title: templateInfo.title,
            childProjectTitle: null,
            status: steps.length > 0 ? 1 : 2, // 1代表已完成
            score: totalScore,
            startTime: overallStartTime,
            endTime: overallEndTime,
            timeUsed: overallTimeUsed,
            appid: templateInfo.appid,
            originId: originId,
            group_id: null,
            group_name: null,
            role_in_group: null,
            group_members: null,
            steps: steps
        };

        return finalReport;

    } catch (error) {
        console.error("构建最终报告时出错:", error);
        throw error; // 将错误向上抛出
    } finally {
        if (connection) connection.release();
    }
}

async function generatePdfReport(reportData) {
    console.log("正在生成PDF报告...");
    try {
        // 1. 读取EJS模板文件
        const templatePath = require('path').join(__dirname, 'report-template.ejs');
        const templateContent = fs.readFileSync(templatePath, 'utf-8');
        
        // 2. 使用EJS渲染HTML，将数据注入模板
        const htmlContent = ejs.render(templateContent, reportData);

        // 3. 启动Puppeteer无头浏览器
        const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
        const page = await browser.newPage();
        
        // 4. 将渲染好的HTML内容加载到页面中
        await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

        // 5. 生成PDF
        const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true });

        // 6. 关闭浏览器
        await browser.close();

        console.log("PDF报告生成成功。");
        return pdfBuffer;

    } catch (error) {
        console.error("生成PDF时发生错误:", error);
        throw new Error("生成PDF报告失败。");
    }
}

// server.js (辅助/业务函数区域)

// --- 新增：使用Node.js原生https模块上传文件的终极解决方案 ---
function uploadPdfWithHttps(url, formData) {
    return new Promise((resolve, reject) => {
        const requestOptions = {
            method: 'POST',
            headers: formData.getHeaders() // 使用form-data生成的头部
        };

        const req = https.request(url, requestOptions, (res) => {
            let responseBody = '';
            res.on('data', (chunk) => {
                responseBody += chunk;
            });
            res.on('end', () => {
                try {
                    // 尝试将响应解析为JSON
                    const parsedResponse = JSON.parse(responseBody);
                    resolve(parsedResponse);
                } catch (e) {
                    // 如果解析失败，可能是纯文本响应
                    resolve(responseBody);
                }
            });
        });

        req.on('error', (error) => {
            reject(error);
        });

        // 将formData流“管道”连接到请求中，这是处理流的最高效方式
        formData.pipe(req);
    });
}
// server.js

// --- API 路由定义 (所有路由必须在顶层独立定义) ---

// 根路径 GET 路由
app.get('/', (req, res) => {
    res.send('API服务器正在运行。');
});


// 用户认证回调路由
app.post('/api/auth/callback', async (req, res) => {
    const { ticket } = req.body;
    if (!ticket) {
        return res.status(400).json({ success: false, message: "请求体中缺少'ticket'参数。" });
    }

    // --- 【测试IP】---

    // 1. 定义一个开发模式IP地址的白名单
    //    您可以根据需要在这里添加更多的IP地址
    const DEV_IPS = [
        '127.0.0.1',      // 本地访问
        '::1',            // 本地访问 (IPv6)
        '82.157.23.35'    // 您指定的需要进入开发模式的IP地址
    ];

    // 2. 获取请求的来源IP地址
    //    这个逻辑会优先考虑Nginx等反向代理设置的真实IP头
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    console.log(`收到来自 IP: ${clientIp} 的认证请求。`);

    // 3. 声明一个变量用于存储最终的token信息
    let tokenInfo;

    try {
        // 4. 判断是否应进入开发/模拟模式
        if (process.env.NODE_ENV === 'development' || DEV_IPS.includes(clientIp)) {
            // 如果环境变量是'development' 或 IP在白名单中，则使用模拟数据
            console.log(`IP地址 ${clientIp} 在开发白名单中，或当前为development环境。启用模拟数据模式。`);
            tokenInfo = await getMockTokenData(ticket);
        } else {
            // 否则，执行真实的API调用
            console.log(`IP地址 ${clientIp} 不在开发白名单中。正在调用真实的iLab-X接口...`);
            tokenInfo = await getTokenFromILabX(ticket);
        }

        // --- 修改结束，后续逻辑保持不变 ---

        // 使用获取到的tokenInfo（无论是真实的还是模拟的）继续执行后续操作
        const createTimeStr = String(tokenInfo.create_time);
        const createTimePrefix = createTimeStr.substring(0, 8);
        const username = tokenInfo.un;
        const originId = `BDS_${createTimePrefix}_${username}`;
        console.log(`成功生成 originId: ${originId}`);
        
        await saveTokenDataToDB(tokenInfo, originId);
        
        return res.status(200).json({
            success: true,
            message: "用户信息获取并存储成功！",
            data: {
                originId: originId,
                username: tokenInfo.un,
                displayName: tokenInfo.dis
            }
        });

    } catch (error) {
        console.error("在 /api/auth/callback 路由中发生错误:", error.message);
        return res.status(500).json({ success: false, message: error.message || "服务器内部发生未知错误。" });
    }
});

// --- 请用这个最终、最干净的版本，替换您代码中现有的 /api/unity/submit-step 接口 ---
// --- 最终修正版：请用这个函数完整替换旧的函数 ---
app.post('/api/unity/submit-step', async (req, res) => {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, message: "请求体格式错误，应为包含 'items' 数组且不为空的对象。" });
    }

    // 1. 批量校验
    const calibratedItems = [];
    for (const item of items) {
        const validationResult = validateAndCalibrateStepData(item);
        if (!validationResult.isValid) {
            console.error("批量数据中存在校验失败的项:", { seq: item.seq, errors: validationResult.errors });
            return res.status(400).json({ success: false, message: `步骤 ${item.seq} 数据无效`, errors: validationResult.errors });
        }
        // --- 修正点：使用正确的字段名 "calibratedData" ---
        calibratedItems.push(validationResult.calibratedData);
    }
    
    // 2. 排序
    calibratedItems.sort((a, b) => a.seq - b.seq);

    // 3. 反向计算时间戳
    const batchSubmissionTime = Date.now();
    let currentEndTime = batchSubmissionTime;
    for (let i = calibratedItems.length - 1; i >= 0; i--) {
        const item = calibratedItems[i];
        item.endTime = currentEndTime;
        item.startTime = currentEndTime - (item.timeUsed * 1000);
        currentEndTime = item.startTime;
    }
    
    // 4. 数据库事务
    let connection;
    try {
        connection = await dbPool.getConnection();
        await connection.beginTransaction();

        for (const item of calibratedItems) {
            const templateSql = "SELECT maxScore FROM experiment_step_templates WHERE seq = ? AND template_id = 'BDS_V1'";
            const [rows] = await connection.execute(templateSql, [item.seq]);
            if (rows.length === 0) throw new Error(`模板表中未找到 seq ${item.seq}`);
            const maxScore = rows[0].maxScore;

            let evaluation = '差';
            if (maxScore > 0) {
                const ratio = item.score / maxScore;
                if (ratio >= 0.9) evaluation = "优";
                else if (ratio >= 0.8) evaluation = "良";
                else if (ratio >= 0.6) evaluation = "中";
            }

            const upsertSql = `
                INSERT INTO experiment_steps (
                    experiment_originId, seq, score, timeUsed, evaluation,
                    startTime, endTime, repeatCount
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)
                ON DUPLICATE KEY UPDATE
                    score = VALUES(score),
                    timeUsed = VALUES(timeUsed),
                    evaluation = VALUES(evaluation),
                    startTime = VALUES(startTime),
                    endTime = VALUES(endTime),
                    repeatCount = repeatCount + 1;
            `;
            
            const values = [
                item.originId, item.seq, item.score, item.timeUsed,
                evaluation, item.startTime, item.endTime
            ];
            
            await connection.execute(upsertSql, values);
        }

        await connection.commit();
        res.status(200).json({ success: true, message: `共 ${calibratedItems.length} 个步骤的数据已成功接收并存储。` });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error("数据库事务失败，已回滚:", error);
        res.status(500).json({ success: false, message: "服务器内部错误，存储批量步骤数据失败。" });
    } finally {
        if (connection) connection.release();
    }
});

app.get('/api/experiments/status/:originId', async (req, res) => {
    try {
        const { originId } = req.params;

        // 1. 从数据库查询该实验已完成的所有步骤
        const sql = "SELECT seq, score FROM experiment_steps WHERE experiment_originId = ? ORDER BY seq ASC";
        const [steps] = await dbPool.execute(sql, [originId]);

        // 2. 在后端进行计算
        let totalScore = 0;
        let highestSeqCompleted = 0;
        if (steps.length > 0) {
            totalScore = steps.reduce((sum, step) => sum + step.score, 0);
            highestSeqCompleted = Math.max(...steps.map(step => step.seq));
        }

        // 3. 根据最高完成步骤，判断解锁逻辑
        let unlockedModules = [1]; // 模块1默认解锁
        if (highestSeqCompleted >= 1) unlockedModules.push(2);
        if (highestSeqCompleted >= 4) unlockedModules.push(3);
        if (highestSeqCompleted >= 17) unlockedModules.push(4);
        
        const canSubmit = highestSeqCompleted >= 20;

        // 4. 返回计算好的状态
        res.status(200).json({
            success: true,
            data: {
                totalScore: totalScore,
                highestSeqCompleted: highestSeqCompleted,
                unlockedModules: unlockedModules,
                canSubmit: canSubmit
            }
        });

    } catch (error) {
        console.error(`查询实验状态时失败 (originId: ${req.params.originId}):`, error);
        res.status(500).json({ success: false, message: "服务器内部错误，查询状态失败。" });
    }
});

// *** 错误修正：将此路由从另一个路由中移出，置于顶层 ***
// 接收完整实验数据的核心业务接口
app.post('/api/experiments/submit', async (req, res) => {
    try {
        const rawData = req.body;
        // console.log("收到原始实验数据:", rawData);

        // ... (此处省略我们之前讨论的数据处理与重构逻辑) ...
        const finalData = { ...rawData };
        finalData.originId = `Sy_${rawData.startTime}_${rawData.username}`;
        let totalScore = 0;
        let currentTime = rawData.startTime;
        const processedSteps = rawData.steps.map(step => {
            const calibratedStep = { ...step };
            const calibratedTimeUsed = Math.abs(step.timeUsed || 0);
            calibratedStep.startTime = currentTime;
            calibratedStep.endTime = currentTime + (calibratedTimeUsed * 1000);
            currentTime = calibratedStep.endTime;
            if (calibratedStep.maxScore > 0) {
                const ratio = calibratedStep.score / calibratedStep.maxScore;
                if (ratio >= 0.9) calibratedStep.evaluation = "优";
                else if (ratio >= 0.8) calibratedStep.evaluation = "良";
                else if (ratio >= 0.6) calibratedStep.evaluation = "中";
                else calibratedStep.evaluation = "差";
            } else {
                calibratedStep.evaluation = "无评分";
            }
            totalScore += calibratedStep.score;
            return calibratedStep;
        });
        finalData.steps = processedSteps;
        finalData.score = totalScore;
        finalData.endTime = currentTime;
        finalData.timeUsed = Math.round((finalData.endTime - finalData.startTime) / 1000);
        finalData.status = (finalData.steps && finalData.steps.length > 0) ? 1 : 2;

        // 暂时不写入数据库，只返回处理结果
        // await saveExperimentData(finalData);

        res.status(200).json({
            success: true,
            message: "数据分析和组包成功！",
            processedData: finalData
        });

    } catch (error) {
        console.error("在 /api/experiments/submit 路由中处理数据时发生错误:", error);
        res.status(500).json({ success: false, message: "服务器内部错误，处理数据失败。" });
    }
});


// --- 新增：“提交结果”按钮调用的数据回传接口 ---
app.post('/api/experiments/submit-results', async (req, res) => {
    const { originId } = req.body;

    if (!originId) {
        return res.status(400).json({ success: false, message: "请求体中缺少 'originId'。" });
    }

    try {
        // 步骤1: 像之前一样，先在本地构建完整的实验报告
        const finalReport = await buildFinalReport(originId, dbPool);

        // 在后端控制台打印报告，用于我们自己调试确认
        console.log("--- 成功组装最终实验结果，准备上传 ---");
        //console.log(JSON.stringify(finalReport, null, 2));

        // --- 新增逻辑：开始上传到外部服务器 ---

        // 步骤2: 从数据库获取此 originId 对应的 access_token
        console.log(`正在为 originId: ${originId} 查询 access_token...`);
        const [[tokenRow]] = await dbPool.execute(
            'SELECT access_token FROM token_info WHERE originId = ?',
            [originId]
        );

        if (!tokenRow || !tokenRow.access_token) {
            throw new Error('未能从数据库中找到有效的 access_token，无法上传数据。');
        }
        const accessToken = tokenRow.access_token;
        console.log("成功获取 access_token。");

        // 步骤3: 构建目标URL
        //const targetUrl = `https://www.ilab-x.com/open/api/v2/data_upload?access_token=${accessToken}`;
        const baseUrl = 'https://www.ilab-x.com/open/api/v2/data_upload';
		const params = new URLSearchParams();
		params.append('access_token', accessToken);
		const targetUrl = `${baseUrl}?${params.toString()}`;
		
		
        // 步骤4: 使用 axios 发送 POST 请求到外部服务器
        console.log(`准备将结果发送至外部服务器: ${targetUrl}`);
        const externalResponse = await axios.post(targetUrl, finalReport, {
            headers: { 'Content-Type': 'application/json' }
        });

        // 步骤5: 检查外部服务器的响应
        if (externalResponse.data && externalResponse.data.code === 0) {
            console.log("成功将结果上传至外部服务器！响应:", externalResponse.data);
            res.status(200).json({
                success: true,
                message: "实验结果已成功生成并上传至服务器！",
            });
        } else {
            console.error("外部服务器返回业务错误:", externalResponse.data);
            // 将外部服务器的错误信息传递给前端
            throw new Error(`外部服务器返回错误: ${externalResponse.data.message || '未知错误'}`);
        }

    } catch (error) {
        // 这个 catch 现在可以捕获 buildFinalReport、数据库查询和 axios 请求的所有错误
        console.error("在提交结果或上传数据过程中发生错误:", error.message);
        res.status(500).json({ 
            success: false, 
            message: error.message || "生成或上传实验报告时发生服务器内部错误。" 
        });
    }
});



// server.js

// server.js (API 路由定义区域)

// --- 最终版本：使用 Node.js v18+ 内置的 fetch, FormData, Blob API ---
app.post('/api/experiments/submit-report', async (req, res) => {
    const { originId } = req.body;
    if (!originId) {
        return res.status(400).json({ success: false, message: "请求体中缺少 'originId'。" });
    }

    try {
        const finalReport = await buildFinalReport(originId, dbPool);
        const pdfBuffer = await generatePdfReport(finalReport);
        console.log("PDF报告已在本地生成，准备使用原生fetch API上传...");

        const [[tokenInfo]] = await dbPool.execute(
            'SELECT access_token, display_name FROM token_info WHERE originId = ?',
            [originId]
        );
        if (!tokenInfo || !tokenInfo.access_token) {
            throw new Error('未能从数据库中找到有效的 access_token，无法上传报告。');
        }
        
        const accessToken = tokenInfo.access_token;
        const appid = finalReport.appid;
        //const filename = `北斗实验报告-${finalReport.username}.pdf`;
		//const sanitizedUsernameForFilename = finalReport.username.replace(/[\\/:"*?<>|"]/g, '');
        const userFacingTitle = `北斗实验报告-${tokenInfo.display_name}`;
        const timestamp = Date.now();
        const randomSuffix = Math.random().toString(36).substring(2, 8);
        const safeFilename = `report_${timestamp}_${randomSuffix}.pdf`;
        console.log(`\n\n[探针日志] 确认新代码已执行。安全文件名是: ${safeFilename}\n\n`);


        const remarks = "自动生成的实验报告PDF";
		
            const baseUrl = 'https://www.ilab-x.com/open/api/v2/attachment_upload';
            
            const params = new URLSearchParams();
            params.append('access_token', accessToken);
            params.append('appid', appid);
            params.append('originId', originId);
            
            // 3. 在URL参数中，'filename' 使用安全文件名, 'title' 使用用户友好的标题
            params.append('filename', safeFilename); 
            params.append('title', userFacingTitle);
            params.append('remarks', remarks);
            const targetUrl = `${baseUrl}?${params.toString()}`;
		
        //const encodedFilename = encodeURIComponent(filename);
        //const encodedTitle = encodeURIComponent(title);
        
        //const targetUrl = `https://www.ilab-x.com/open/api/v2/attachment_upload?access_token=${accessToken}&appid=${appid}&originId=${originId}&filename=${encodedFilename}&title=${encodedTitle}&remarks=${encodeURIComponent(remarks)}`;

        // --- 核心修改点：使用 Node.js 18+ 内置 API ---

        // 1. 将 Buffer 转换为 Blob
        const pdfBlob = new Blob([pdfBuffer], { type: 'application/pdf' });

        // 2. 创建 FormData 并添加 Blob
        const formData = new FormData();
        formData.append('file', pdfBlob, safeFilename);

        // 3. 使用内置的 fetch 发送请求
        console.log(`正在使用原生fetch将PDF上传至: https://www.ilab-x.com/open/api/v2/attachment_upload`);
        
        const externalResponse = await fetch(targetUrl, {
            method: 'POST',
            body: formData, // 直接将 FormData 对象作为 body，fetch 会自动设置正确的头部信息
        });
        
        // 4. 处理响应
		
        if (!externalResponse.ok) {
            // 捕获 HTTP 错误，例如 404, 500 等
            const errorBody = await externalResponse.text(); // 尝试读取错误文本
            console.error(`外部服务器返回HTTP错误 (状态: ${externalResponse.status}):`, errorBody);
            throw new Error(`外部服务器返回HTTP错误 (状态: ${externalResponse.status})`);
        }

        const responseText = await externalResponse.text();
        let payload;

        try {
            // 尝试将响应文本解析为 JSON
            payload = JSON.parse(responseText);
        } catch (e) {
            // 如果外部服务器返回了 200 OK，但响应体不是有效的 JSON
            console.error("无法将外部服务器的响应解析为JSON。收到的响应体:", responseText);
            throw new Error("外部服务器响应格式错误，不是有效的JSON。");
        }

        // 现在我们确认 payload 是一个有效的 JSON 对象，接着检查业务逻辑代码
        if (payload.code === 0) {
            // 这是唯一的成功路径！
            console.log("外部服务器确认上传成功。现在将PDF返回给前端浏览器进行下载。");

            // --- 核心修改点：不再返回JSON，而是返回文件 ---

            
            // ---【核心解决方案】---
            // 在发送前，对 pdfBuffer 进行最终的、强制性的安全检查
            if (pdfBuffer && pdfBuffer.length > 100) { // 检查Buffer是否存在且体积大于100字节
                console.log(`[最终检查] PDF Buffer 有效，体积大小为: ${Math.round(pdfBuffer.length / 1024)} KB。即将发送。`);
                
                // 只有通过检查，才会执行真正的发送操作
                res.setHeader('Content-Type', 'application/pdf');
                res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
                res.send(pdfBuffer);

            } else {
                console.error('[最终检查] 致命错误：pdfBuffer 在发送前一刻变为空或无效！');
                
                // 主动抛出一个清晰的错误，这会被外层的 catch 块捕获
                // catch 块会给前端返回一个标准的JSON错误，前端的alert会显示这个消息
                throw new Error('服务器内部错误：未能生成有效的PDF报告内容。');
            }
            // --- 解决方案结束 ---

        } else {
            // 失败逻辑保持不变
            console.error("外部服务器返回业务逻辑错误:", payload);
            throw new Error(`外部服务器返回业务错误: ${payload.message || '无详细信息'} (Code: ${payload.code || 'N/A'})`);
        }
		

    } catch (error) {
        console.error("在生成或上传报告过程中发生错误:", error.message);
        res.status(500).json({ success: false, message: error.message || "生成或上传报告时发生服务器内部错误。" });
    }
});

// --- 服务器启动 ---
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`服务器正在 http://localhost:${PORT} 上运行`);
});