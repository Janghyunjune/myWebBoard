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

// 개행 문자를 <br> 태그로 변환
function nl2br(str) {
    if (typeof str != 'string') return str;
    return str.replace(/\n/g, '<br>');
}

// 게시글 목록 라우팅 설정 (/board/list{/:page})
router.route('/list{/:page}')
.get(async (req, res) => {
    let page = Number(req.params.page) || 0;
    const pageCount = 5;
    let totalCount = 0;
    let totalPage = 0;
    let offset = 0;

    const dbConn = require('../db/dbConnect');

    try {
        let sql = 'select count(*) as cnt from board';
        let [results] = await dbConn.query(sql);
        totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount / pageCount);
        if (page >= totalPage) page = totalPage - 1;
        if (page < 0 || Number.isNaN(page)) page = 0;
        offset = page * pageCount;
    } catch (err) {
        console.error('전체 글 개수 조회 오류:', err);
        return res.status(400).send('게시판 목록 조회 오류');
    }

    try {
        let sql = 'select idx, userid, title, reg_date, hit from board order by idx desc limit ?, ?';
        let [rows] = await dbConn.query(sql, [offset, pageCount]);
        return res.render('list', { rows: rows, page: page, totalPage: totalPage });
    } catch (err) {
        console.error(`${page} 페이지 글목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
});

// 글 보기 라우팅 설정 (/board/view/:idx)
router.route('/view/:idx')
.get(async (req, res) => {
    let idx = req.params.idx;
    const dbConn = require('../db/dbConnect');

    try {
        let sql = 'select * from board where idx = ?';
        let [rows] = await dbConn.query(sql, [idx]);
        if (rows.length == 0) return res.status(400).send('글이 존재하지 않습니다.');
        rows[0].content = nl2br(rows[0].content);
        return res.render('view', { row: rows[0] });
    } catch (err) {
        console.error(`${idx} 번호글 조회 오류:`, err);
        return res.status(400).send('글 조회 오류');
    }
});

// 글 수정 라우팅 설정 (/board/edit/:idx)
router.route('/edit/:idx')
.get(async (req, res) => {
    let idx = req.params.idx;
    const dbConn = require('../db/dbConnect');

    try {
        let sql = 'select * from board where idx = ?';
        let [rows] = await dbConn.query(sql, [idx]);
        if (rows.length == 0) return res.status(400).send('글이 존재하지 않습니다.');
        return res.render('edit', { row: rows[0] });
    } catch (err) {
        console.error(`${idx} 번호글 수정 화면 조회 오류:`, err);
        return res.status(400).send('글 수정 화면 조회 오류');
    }
})
.post(async (req, res) => {
    let idx = req.params.idx;
    const { userid, title, content } = req.body;
    if (!userid || !title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }

    const dbConn = require('../db/dbConnect');

    try {
        let sql = 'update board set title = ?, content = ? where idx = ?';
        await dbConn.query(sql, [title, content, idx]);
        return res.render('edit_res', { error: false });
    } catch (err) {
        console.error(`${idx} 번호글 수정 오류:`, err);
        return res.render('edit_res', { error: true });
    }
});

// 글 삭제 라우팅 설정 (/board/del/:idx)
router.route('/del/:idx')
.get((req, res) => {
    let idx = req.params.idx;
    return res.render('del', { idx: idx });
})
.post(async (req, res) => {
    let idx = req.params.idx;
    const dbConn = require('../db/dbConnect');

    try {
        let sql = 'delete from board where idx = ?';
        await dbConn.query(sql, [idx]);
        return res.render('del_res', { error: false });
    } catch (err) {
        console.error(`${idx} 번호글 삭제 오류:`, err);
        return res.render('del_res', { error: true });
    }
});

// 라우터 모듈 내보내기
module.exports = router;
