// express 모듈 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();

// 게시글 작성 라우팅 설정 (/board/write)
router.route('/write')
.get((req, res) => {
    // 글쓰기 화면 렌더링
    res.render('write');
})
.post(async (req, res) => {
    // POST 데이터 얻기
    const { userid, title, content } = req.body;
    // 필수값 검사
    if (!userid || !title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }

    // DB 연결 풀 불러오기
    const dbConn = require('../db/dbConnect');

    // 게시글 추가
    try {
        let sql = `insert into board values(NULL, '${userid}', '${title}', '${content}', 0, now(), '')`;
        let [results] = await dbConn.query(sql);
        console.log('게시글 등록 성공:', results);
        return res.render('write_res', { error: false });
    } catch (err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});

// 라우터 모듈 내보내기
module.exports = router;
