// express module 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();
// mysql 연결 불러오기
const dbConn = require('../db/dbConnect');

// 회원가입 라우팅
router.route('/reg')
    .get((req, res) => {
        res.render('register');
    })
    .post(async (req, res) => {
        const { userid, passwd, name, email } = req.body;
        if (!userid || !passwd || !name || !email) {
            return res.status(400).send('필수값이 입력되지 않았습니다.');
        }

        try {
            // 사용자 존재 여부 조회
            let sql = `select * from user where userid='${userid}'`;
            let [rows] = await dbConn.query(sql);
            if (rows.length > 0) {
                return res.render('register_res', { error: true, msg: '이미 사용중인 아이디 입니다.' });
            }

            // 사용자 추가
            let insertSql = `insert into user values('${userid}',password('${passwd}'),'${name}','${email}',now())`;
            let [results] = await dbConn.query(insertSql);
            console.log('사용자 등록 성공', results);
            return res.render('register_res', { error: false, name: name });
        } catch (err) {
            console.error('쿼리 실행 오류:', err);
            return res.status(400).send('쿼리 실행 오류');
        }
    });

// 로그인 라우팅
router.route('/login')
    .get((req, res) => {
        res.render('login');
    })
    .post(async (req, res) => {

    });

module.exports = router;