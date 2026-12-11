// express 모듈 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();

// 회원가입 라우팅 설정 (/users/reg)
router.route('/reg')
.get((req, res) => {
    if (req.session && req.session.userid) {
        return res.redirect('/board/list');
    }
    res.render('register');
})
.post(async (req, res) => {
    // POST 데이터 얻기
    const { userid, passwd, name, email } = req.body;
    // 필수값 검사
    if (!userid || !passwd || !name || !email) {
        return res.render('register_res', { error: true, msg: '필수값이 입력되지 않았습니다.' });
    }

    // DB 연결 풀 불러오기
    const dbConn = require('../db/dbConnect');

    // 아이디 중복 여부 확인
    try {
        let sql = 'select userid from user where userid = ?';
        let [rows] = await dbConn.query(sql, [userid]);
        if (rows.length > 0) {
            console.error('중복 아이디');
            return res.render('register_res', { error: true, msg: '이미 사용중인 아이디 입니다.' });
        }
    } catch (err) {
        console.error('쿼리 실행 오류:', err);
        return res.render('register_res', { error: true, msg: '회원가입 처리 중 오류가 발생했습니다.' });
    }

    // 사용자 추가
    try {
        let sql = 'insert into user values(?, password(?), ?, ?, now())';
        let [results] = await dbConn.query(sql, [userid, passwd, name, email]);
        console.log('사용자 등록 성공:', results);
        return res.render('register_res', { error: false, name: name });
    } catch (err) {
        console.error('쿼리 실행 오류:', err);
        return res.render('register_res', { error: true, msg: '회원 등록 중 오류가 발생했습니다.' });
    }
});

// 로그인 라우팅 설정 (/users/login)
router.route('/login')
.get((req, res) => {
    if (req.session && req.session.userid) {
        return res.redirect('/board/list');
    }
    res.render('login');
})
.post(async (req, res) => {
    // POST 데이터 얻기
    const { userid, passwd } = req.body;
    // 필수값 검사
    if (!userid || !passwd) {
        return res.render('login_res', { error: true, msg: '아이디와 비밀번호를 모두 입력해주세요.' });
    }

    // DB 연결 풀 불러오기
    const dbConn = require('../db/dbConnect');

    // 사용자 확인
    try {
        let sql = 'select userid, name from user where userid = ? and passwd = password(?)';
        let [rows] = await dbConn.query(sql, [userid, passwd]);
        if (rows.length == 0) {
            console.error('로그인 오류');
            return res.render('login_res', { error: true, msg: '아이디 또는 비밀번호가 일치하지 않습니다.' });
        }
        console.log('사용자 로그인:', userid);
        let name = rows[0].name;

        // 세션에 인증 정보 저장
        req.session.userid = userid;
        req.session.name = name;

        // 로그인 성공 후 게시판 목록으로 이동
        return res.redirect('/board/list');
    } catch (err) {
        console.error('쿼리 실행 오류:', err);
        return res.render('login_res', { error: true, msg: '로그인 처리 중 오류가 발생했습니다.' });
    }
});

// 로그아웃 라우팅 설정 (/users/logout)
router.get('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('세션 종료 오류:', err);
        }
        return res.redirect('/users/login');
    });
});

// 사용자 마이페이지 (/users/info)
router.route('/info')
.get(async (req, res) => {
    if (!req.session || !req.session.userid) {
        return res.redirect('/users/login');
    }

    const userid = req.session.userid;
    const dbConn = require('../db/dbConnect');

    try {
        let [userRows] = await dbConn.query('select userid, name, email from user where userid = ?', [userid]);
        if (userRows.length == 0) {
            return res.redirect('/users/logout');
        }
        let [statRows] = await dbConn.query(
            'select count(*) as postCount, coalesce(sum(hit), 0) as totalHit from board where userid = ?',
            [userid]
        );

        return res.render('info', {
            user: userRows[0],
            stats: statRows[0],
            loginUser: { userid: req.session.userid, name: req.session.name },
            msg: req.query.msg || '',
            error: req.query.error === '1'
        });
    } catch (err) {
        console.error('마이페이지 조회 오류:', err);
        return res.status(500).send('회원 정보를 불러오는 중 오류가 발생했습니다.');
    }
})
.post(async (req, res) => {
    if (!req.session || !req.session.userid) {
        return res.redirect('/users/login');
    }

    const userid = req.session.userid;
    const { name, email, passwd } = req.body;
    if (!name || !email) {
        return res.redirect('/users/info?error=1&msg=' + encodeURIComponent('이름과 이메일을 입력해주세요.'));
    }

    const dbConn = require('../db/dbConnect');

    try {
        if (passwd && passwd.trim() !== '') {
            await dbConn.query(
                'update user set name = ?, email = ?, passwd = password(?) where userid = ?',
                [name.trim(), email.trim(), passwd, userid]
            );
        } else {
            await dbConn.query(
                'update user set name = ?, email = ? where userid = ?',
                [name.trim(), email.trim(), userid]
            );
        }
        req.session.name = name.trim();
        return res.redirect('/users/info?msg=' + encodeURIComponent('회원 정보가 수정되었습니다.'));
    } catch (err) {
        console.error('회원 정보 수정 오류:', err);
        return res.redirect('/users/info?error=1&msg=' + encodeURIComponent('회원 정보 수정 중 오류가 발생했습니다.'));
    }
});

// 라우터 모듈 내보내기
module.exports = router;
