import Link from 'next/link';
import s from '@/app/association.module.css';
export const metadata = { title: '회원 등급 | 세종로컬창업가협회' };
export default function Page() {
  return <main className={s.page}><h1>회원 등급</h1><table className={s.table}><thead><tr><th>등급</th><th>게시판</th><th>등급 변경</th></tr></thead><tbody>
    <tr><td>일반 회원</td><td>게시글·댓글 열람</td><td>회원가입</td></tr>
    <tr><td>승인 대기</td><td>게시글·댓글 열람</td><td>로컬 창업가 가입 후 심사 대기</td></tr>
    <tr><td>정회원</td><td>사진 게시글·댓글 작성, 본인 글 수정·삭제</td><td>최고관리자 승인</td></tr>
    <tr><td>최고관리자</td><td>전체 게시글 관리, 회원·자문위원 소개 관리</td><td>기존 최고관리자 지정</td></tr>
  </tbody></table><p>활동이 정지되거나 탈퇴 처리된 계정은 게시글과 댓글을 작성할 수 없습니다.</p><nav className={s.links}><Link href="/mypage">내 회원 정보</Link><Link href="/sero-talk">세로 토크</Link><Link href="/signup">회원가입</Link></nav></main>;
}
