// express 모듈 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();

// 회원가입 라우팅 설정 (/users/reg)
router.route('/reg')
.get((req, res) => {
    // 회원가입 화면 렌더링
    res.render('register');
})
.post(async (req, res) => {
    // POST 데이터 얻기
    const { userid, passwd, name, email } = req.body;
    // 필수값 검사
    if (!userid || !passwd || !name || !email) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }

    // DB 연결 풀 불러오기
    const dbConn = require('../db/dbConnect');

    // 아이디 중복 여부 확인
    try {
        let sql = `select * from user where userid='${userid}'`;
        let [rows] = await dbConn.query(sql);
        if (rows.length > 0) {
            console.error('중복 아이디');
            return res.render('register_res', { error: true, msg: '이미 사용중인 아이디 입니다.' });
        }
    } catch (err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }

    // 사용자 추가
    try {
        let sql = `insert into user values('${userid}', password('${passwd}'), '${name}', '${email}', now())`;
        let [results] = await dbConn.query(sql);
        console.log('사용자 등록 성공:', results);
        return res.render('register_res', { error: false, name: name });
    } catch (err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});

// 로그인 라우팅 설정 (/users/login)
router.route('/login')
.get((req, res) => {
    // 로그인 화면 렌더링
    res.render('login');
})
.post(async (req, res) => {
    // POST 데이터 얻기
    const { userid, passwd } = req.body;
    // 필수값 검사
    if (!userid || !passwd) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }

    // DB 연결 풀 불러오기
    const dbConn = require('../db/dbConnect');

    // 사용자 확인
    try {
        let sql = `select * from user where userid='${userid}' and passwd=password('${passwd}')`;
        let [rows] = await dbConn.query(sql);
        if (rows.length == 0) {
            console.error('로그인 오류');
            return res.render('login_res', { error: true, msg: '아이디 또는 비밀번호가 일치하지 않습니다.' });
        }
        console.log('사용자 로그인:', userid);
        let name = rows[0].name;

        // 세션에 인증 정보 저장
        req.session.userid = userid;
        req.session.name = name;

        return res.render('login_res', { error: false, name: name });
    } catch (err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});

// 사용자 정보 확인 (/users/info)
router.route('/info')
.get((req, res) => {
    // 세션에서 인증 정보 얻기
    let userid = req.session.userid;
    let name = req.session.name;
    if (!userid || !name) {
        return res.status(401).send('로그인이 필요합니다.');
    }
    return res.status(200).send(`사용자 정보 : ${userid} / ${name}`);
});

// 라우터 모듈 내보내기
module.exports = router;
