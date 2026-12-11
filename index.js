// 환경변수 불러오기
require('dotenv').config();
// express 모듈 불러오기
const express = require('express');
// path 모듈 불러오기
const path = require('path');
// crypto 모듈 불러오기 (세션 비밀키 생성용)
const crypto = require('crypto');
// express-session 모듈 불러오기
const session = require('express-session');

// 서버 생성
const app = express();
// 포트 설정
const PORT = Number(process.env.PORT) || 3000;

// 뷰 엔진 설정 (EJS)
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 정적 파일 서비스 설정
app.use(express.static(path.join(__dirname, 'public')));

// 바디파서 설정 (POST 요청 데이터 파싱)
app.use(express.json()); // application/json 파싱
app.use(express.urlencoded({ extended: true })); // application/x-www-form-urlencoded 파싱

// 세션 미들웨어 설정 (라우터 등록보다 위에 위치해야 함)
app.use(session({
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'), // 세션 비밀키
    resave: false, // 변경 사항이 없으면 세션 다시 저장 안 함
    saveUninitialized: false, // 빈 세션 저장 방지
    cookie: { maxAge: 1000 * 60 * 60 * 24 } // 쿠키 유효기간: 24시간
}));

// 루트 경로 응답 (로그인 여부에 따라 이동)
app.get('/', (req, res) => {
    if (req.session && req.session.userid) {
        return res.redirect('/board/list');
    }
    return res.redirect('/users/login');
});

// 라우터 미들웨어 등록
app.use('/users', require('./routes/userRoutes'));
app.use('/board', require('./routes/boardRoutes'));

// 서버 실행
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on port:${PORT}`);
});
