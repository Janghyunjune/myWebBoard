// express 모듈 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();

// 로그인 세션 확인 미들웨어 (비로그인 시 로그인 페이지로 이동)
function requireLogin(req, res, next) {
    if (!req.session || !req.session.userid) {
        return res.redirect('/users/login');
    }
    next();
}

// 개행 문자를 <br> 태그로 변환
function nl2br(str) {
    if (typeof str != 'string') return str;
    return str.replace(/\r?\n/g, '<br>');
}

// 목록 필터/검색 조건 쿼리스트링 생성
function buildListQuery(query) {
    const params = new URLSearchParams();
    if (query.searchType && query.keyword) {
        params.set('searchType', query.searchType);
        params.set('keyword', query.keyword);
    }
    if (query.sort && query.sort !== 'latest') {
        params.set('sort', query.sort);
    }
    if (query.mine === '1') {
        params.set('mine', '1');
    }
    const str = params.toString();
    return str ? `?${str}` : '';
}

// 모든 게시판 경로에 로그인 체크 적용
router.use(requireLogin);

// 게시글 작성 라우팅 설정 (/board/write)
router.route('/write')
.get((req, res) => {
    res.render('write', {
        userid: req.session.userid,
        loginUser: { userid: req.session.userid, name: req.session.name }
    });
})
.post(async (req, res) => {
    const userid = req.session.userid;
    const { title, content } = req.body;
    if (!title || !content) {
        return res.render('write_res', { error: true, msg: '제목과 내용을 모두 입력해주세요.' });
    }

    const dbConn = require('../db/dbConnect');

    try {
        let sql = 'insert into board values(NULL, ?, ?, ?, 0, now(), "")';
        let [results] = await dbConn.query(sql, [userid, title, content]);
        console.log('게시글 등록 성공:', results);
        return res.redirect('/board/list');
    } catch (err) {
        console.error('쿼리 실행 오류:', err);
        return res.render('write_res', { error: true, msg: '글 등록 중 오류가 발생했습니다.' });
    }
});

// 게시글 목록 라우팅 설정 (/board/list{/:page})
router.route('/list{/:page}')
.get(async (req, res) => {
    let page = Number(req.params.page) || 0;
    const pageCount = 5;
    let totalCount = 0;
    let totalPage = 0;
    let offset = 0;

    // 검색/정렬/내 글 보기 파라미터
    const searchType = ['title', 'userid', 'content'].includes(req.query.searchType) ? req.query.searchType : 'title';
    const keyword = (req.query.keyword || '').trim();
    const sort = req.query.sort === 'hit' ? 'hit' : 'latest';
    const mine = req.query.mine === '1' ? '1' : '0';

    const whereClauses = [];
    const whereParams = [];
    if (mine === '1') {
        whereClauses.push('userid = ?');
        whereParams.push(req.session.userid);
    }
    if (keyword) {
        whereClauses.push(`${searchType} like ?`);
        whereParams.push(`%${keyword}%`);
    }
    const whereSql = whereClauses.length > 0 ? 'where ' + whereClauses.join(' and ') : '';
    const orderSql = sort === 'hit' ? 'order by hit desc, idx desc' : 'order by idx desc';

    const dbConn = require('../db/dbConnect');

    try {
        let countSql = `select count(*) as cnt from board ${whereSql}`;
        let [results] = await dbConn.query(countSql, whereParams);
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
        let listSql = `select idx, userid, title, reg_date, hit from board ${whereSql} ${orderSql} limit ?, ?`;
        let [rows] = await dbConn.query(listSql, [...whereParams, offset, pageCount]);
        const queryString = buildListQuery({ searchType, keyword, sort, mine });
        return res.render('list', {
            rows: rows,
            page: page,
            totalPage: totalPage,
            totalCount: totalCount,
            searchType: searchType,
            keyword: keyword,
            sort: sort,
            mine: mine,
            queryString: queryString,
            loginUser: { userid: req.session.userid, name: req.session.name }
        });
    } catch (err) {
        console.error(`${page} 페이지 글목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
});

// 글 보기 라우팅 설정 (/board/view/:idx)
router.route('/view/:idx')
.get(async (req, res) => {
    let idx = req.params.idx;
    let page = Number(req.query.page) || 0;
    if (page < 0 || Number.isNaN(page)) page = 0;
    const queryString = buildListQuery(req.query);

    const dbConn = require('../db/dbConnect');

    try {
        let sql = 'select * from board where idx = ?';
        let [rows] = await dbConn.query(sql, [idx]);
        if (rows.length == 0) return res.status(404).send('글이 존재하지 않습니다.');

        // 글 작성자가 아닌 경우에만 조회수 증가
        if (rows[0].userid !== req.session.userid) {
            await dbConn.query('update board set hit = hit + 1 where idx = ?', [idx]);
            rows[0].hit += 1;
        }

        rows[0].content = nl2br(rows[0].content);
        return res.render('view', {
            row: rows[0],
            page: page,
            queryString: queryString,
            loginUser: { userid: req.session.userid, name: req.session.name }
        });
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
        if (rows.length == 0) return res.status(404).send('글이 존재하지 않습니다.');

        // 작성자 본인 확인
        if (rows[0].userid !== req.session.userid) {
            return res.render('edit_res', { error: true, msg: '글 작성자 본인만 수정할 수 있습니다.' });
        }

        return res.render('edit', {
            row: rows[0],
            loginUser: { userid: req.session.userid, name: req.session.name }
        });
    } catch (err) {
        console.error(`${idx} 번호글 수정 화면 조회 오류:`, err);
        return res.status(400).send('글 수정 화면 조회 오류');
    }
})
.post(async (req, res) => {
    let idx = req.params.idx;
    const { title, content } = req.body;
    if (!title || !content) {
        return res.render('edit_res', { error: true, msg: '제목과 내용을 모두 입력해주세요.' });
    }

    const dbConn = require('../db/dbConnect');

    try {
        let [rows] = await dbConn.query('select userid from board where idx = ?', [idx]);
        if (rows.length == 0) {
            return res.render('edit_res', { error: true, msg: '글이 존재하지 않습니다.' });
        }
        if (rows[0].userid !== req.session.userid) {
            return res.render('edit_res', { error: true, msg: '글 작성자 본인만 수정할 수 있습니다.' });
        }

        let sql = 'update board set title = ?, content = ? where idx = ? and userid = ?';
        await dbConn.query(sql, [title, content, idx, req.session.userid]);
        return res.redirect('/board/list');
    } catch (err) {
        console.error(`${idx} 번호글 수정 오류:`, err);
        return res.render('edit_res', { error: true, msg: '글 수정 중 오류가 발생했습니다.' });
    }
});

// 글 삭제 라우팅 설정 (/board/del/:idx)
router.route('/del/:idx')
.get(async (req, res) => {
    let idx = req.params.idx;
    const dbConn = require('../db/dbConnect');

    try {
        let [rows] = await dbConn.query('select idx, userid, title from board where idx = ?', [idx]);
        if (rows.length == 0) return res.status(404).send('글이 존재하지 않습니다.');

        // 작성자 본인 확인
        if (rows[0].userid !== req.session.userid) {
            return res.render('del_res', { error: true, msg: '글 작성자 본인만 삭제할 수 있습니다.' });
        }

        return res.render('del', {
            idx: idx,
            row: rows[0],
            loginUser: { userid: req.session.userid, name: req.session.name }
        });
    } catch (err) {
        console.error(`${idx} 번호글 삭제 화면 조회 오류:`, err);
        return res.status(400).send('글 삭제 화면 조회 오류');
    }
})
.post(async (req, res) => {
    let idx = req.params.idx;
    const dbConn = require('../db/dbConnect');

    try {
        let [rows] = await dbConn.query('select userid from board where idx = ?', [idx]);
        if (rows.length == 0) {
            return res.render('del_res', { error: true, msg: '글이 존재하지 않습니다.' });
        }
        if (rows[0].userid !== req.session.userid) {
            return res.render('del_res', { error: true, msg: '글 작성자 본인만 삭제할 수 있습니다.' });
        }

        let sql = 'delete from board where idx = ? and userid = ?';
        await dbConn.query(sql, [idx, req.session.userid]);
        return res.redirect('/board/list');
    } catch (err) {
        console.error(`${idx} 번호글 삭제 오류:`, err);
        return res.render('del_res', { error: true, msg: '글 삭제 중 오류가 발생했습니다.' });
    }
});

// 라우터 모듈 내보내기
module.exports = router;
