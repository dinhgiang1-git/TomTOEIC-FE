export function vocabularySaveErrorMessage(error: unknown, en: boolean): string {
  const t = (vi: string, english: string) => (en ? english : vi);
  if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    error.message === 'Local progress could not be saved'
  )
    return t(
      'Trình duyệt chưa lưu được tiến độ. Kiểm tra quyền lưu trữ trên thiết bị rồi thử lại.',
      'Your browser could not save progress. Check storage permissions and retry.'
    );
  const status =
    error && typeof error === 'object' && 'status' in error
      ? (error as { status: unknown }).status
      : undefined;
  if (status === 401)
    return t(
      'Phiên đăng nhập đã hết hạn. Đăng nhập lại để lưu kết quả.',
      'Your session expired. Sign in again to save this answer.'
    );
  if (status === 403)
    return t(
      'Tài khoản hiện chưa có quyền lưu kết quả này.',
      'Your account does not have access to save this answer.'
    );
  if (status === 400 || status === 404 || status === 409)
    return t(
      'Nội dung bài học đã thay đổi hoặc chưa hợp lệ. Tải lại chủ đề rồi thử lại nhé.',
      'The lesson content has changed or is invalid. Reload the topic and try again.'
    );
  if (typeof status === 'number' && status >= 500)
    return t(
      'Máy chủ chưa lưu được kết quả. Hãy thử lưu lại sau một lát.',
      'The server could not save your answer. Please retry shortly.'
    );
  return t(
    'Chưa lưu được kết quả. Kiểm tra kết nối rồi thử lưu lại nhé.',
    'Your answer could not be saved. Check your connection and retry.'
  );
}
