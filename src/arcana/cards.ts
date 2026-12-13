const majors =
  "The Fool|The Magician|The High Priestess|The Empress|The Emperor|The Hierophant|The Lovers|The Chariot|Strength|The Hermit|Wheel of Fortune|Justice|The Hanged Man|Death|Temperance|The Devil|The Tower|The Star|The Moon|The Sun|Judgement|The World".split(
    "|",
  );
const vi =
  "Kẻ Khờ|Nhà Ảo Thuật|Nữ Tư Tế|Hoàng Hậu|Hoàng Đế|Giáo Hoàng|Đôi Tình Nhân|Cỗ Xe|Sức Mạnh|Ẩn Sĩ|Bánh Xe Số Phận|Công Lý|Người Treo Ngược|Cái Chết|Tiết Chế|Ác Quỷ|Tòa Tháp|Ngôi Sao|Mặt Trăng|Mặt Trời|Phán Xét|Thế Giới".split(
    "|",
  );
export const suits = ["Ẩn chính", "Cốc", "Tiền", "Kiếm", "Gậy"];
const rows = `vách đá|khởi đầu|Một bước thử mở ra trải nghiệm ngoài dự tính.|bốc đồng|Sự háo hức dễ che mất rủi ro ngay trước mắt.|Chọn một thử nghiệm có thể dừng sau một ngày.
bốn bảo vật|chủ động|Những kỹ năng rời rạc có thể kết hợp thành một kế hoạch.|phân tán|Có nhiều công cụ trong tay vẫn dễ lúng túng nếu mục đích mơ hồ.|Hoàn thành một việc chỉ bằng nguồn lực sẵn có.
cuộn sách|trực giác|Im lặng giúp bạn nhận ra điều chưa gọi được thành lời.|nhiễu động|Quá nhiều lời bàn có thể lấn át cảm nhận ban đầu.|Viết cảm giác đầu tiên rồi tìm bằng chứng kiểm tra lại.
đồng lúa|nuôi dưỡng|Sự chăm sóc đều đặn tạo điều kiện để điều mới lớn lên.|cạn sức|Chăm lo mọi nhu cầu xung quanh dễ khiến bạn quên mình.|Dành một khoảng nghỉ trước khi nhận thêm việc.
ngai đầu cừu|kỷ luật|Ranh giới rõ giúp mọi người biết phần trách nhiệm của mình.|cứng nhắc|Quy tắc cũ có thể đang bó hẹp một tình huống mới.|Thử bỏ một quy định đã mất tác dụng.
hai chìa khóa|dẫn dắt|Kinh nghiệm truyền lại có thể rút ngắn đường học.|tự vấn|Một khuôn mẫu quen thuộc chưa hẳn hợp với giá trị riêng.|Hỏi người đi trước vì sao họ chọn cách ấy.
thiên thần|đồng điệu|Sự gắn bó sâu hơn khi lựa chọn phản ánh giá trị cả hai cùng coi trọng.|lệch nhịp|Sức hút có thể cùng tồn tại với khác biệt về cam kết.|Nói rõ điều bạn cần trước khi tìm điểm chung.
hai nhân sư|định hướng|Các động lực trái chiều cần một đích đến chung.|mất lái|Càng vội tiến lên càng khó nhận ra mình đang đi lệch.|Chọn một tiêu chí để biết lúc nào nên đổi hướng.
sư tử|kiên nhẫn|Sự mềm mỏng có thể làm dịu một phản ứng mạnh.|tự nghi ngờ|Áp lực phải luôn vững vàng khiến việc thừa nhận mệt mỏi khó hơn.|Dừng một nhịp trước khi đáp lời lúc nóng.
đèn lồng|chiêm nghiệm|Khoảng lặng riêng cho bạn cơ hội nghe rõ suy nghĩ của mình.|cô lập|Thu mình quá lâu dễ khiến những suy đoán thiếu người đối chiếu.|Chia sẻ một điều còn vướng với người biết lắng nghe.
bánh xe|chuyển biến|Hoàn cảnh đổi thay có thể mở lối ngoài kế hoạch.|lặp lại|Một thói quen cũ dễ kéo bạn về cùng điểm mắc kẹt.|Tìm mắt xích có thể thay đổi trong vòng lặp gần nhất.
cán cân|công bằng|Đặt dữ kiện cạnh trách nhiệm giúp nhìn rõ hệ quả từng lựa chọn.|thiên lệch|Một phía có thể đang được đánh giá bằng tiêu chuẩn khác.|Thử áp dụng cùng tiêu chí khi đổi vai.
hào quang|đổi góc nhìn|Tạm ngừng thúc ép có thể hé lộ cách hiểu khác.|trì hoãn|Chờ đợi mà thiếu điều kiện kết thúc có thể trở thành sự hy sinh vô hạn.|Đặt ngày xem lại điều bạn đang chờ.
hoa hồng trắng|khép lại|Một vai trò cũ có thể cần kết thúc để nhường chỗ cho điều khác.|níu giữ|Nỗi tiếc công sức đã bỏ ra dễ kéo dài một giai đoạn quá hạn.|Ghi điều đáng giữ và điều đã có thể buông.
hai chiếc cốc|điều hòa|Hai nhu cầu khác nhau có thể được đáp ứng ở những thời điểm khác nhau.|quá đà|Một ưu tiên đang lấn sang khoảng sống dành cho phần còn lại.|Thử điều chỉnh lịch một tuần rồi đánh giá.
xiềng xích|ràng buộc|Một phần thưởng trước mắt có thể đi kèm cái giá về tự do.|tháo gỡ|Nhìn ra thói quen lệ thuộc là bước đầu lấy lại quyền lựa chọn.|Tách điều bạn muốn khỏi điều bạn thấy mình buộc phải làm.
tia sét|đổ vỡ|Một giả định lung lay có thể làm lộ điểm yếu của cả kế hoạch.|né tránh|Sợ xáo trộn dễ khiến dấu hiệu cần sửa chữa bị bỏ qua.|Kiểm tra giả định quan trọng nhất và chuẩn bị phương án dự phòng.
bầu trời sao|hy vọng|Sau biến động, một dấu hiệu hồi phục nhỏ cũng đáng được ghi nhận.|nản lòng|Khoảng cách tới lý tưởng có thể làm lu mờ tiến bộ thật.|So sánh hôm nay với tuần trước bằng một thay đổi cụ thể.
con đường giữa hai tháp|bất định|Khi thông tin còn mờ, nỗi lo dễ lấp đầy những khoảng trống.|sáng tỏ|Một chi tiết mới có thể giúp tách linh cảm khỏi điều đã biết.|Chia trang giấy thành hai cột điều đã thấy và điều đang đoán.
hoa hướng dương|niềm vui|Sự cởi mở khiến những điều giản dị trở nên đáng quý.|kỳ vọng cao|Áp lực phải vui có thể khiến cảm xúc phức tạp bị gạt đi.|Gọi tên cả niềm vui lẫn điều còn băn khoăn.
tiếng kèn|thức tỉnh|Nhìn lại một quyết định cũ có thể giúp bạn chọn khác lần này.|tự trách|Phán xét bản thân quá nặng khó để lại chỗ cho việc sửa sai.|Đổi một lời tự trách thành một hành động bù đắp.
vòng nguyệt quế|trọn vẹn|Nhiều trải nghiệm riêng lẻ đang kết thành một bài học chung.|dang dở|Một việc nhỏ chưa khép lại có thể giữ sự chú ý ở quá khứ.|Hoàn tất hoặc chủ động hủy một cam kết còn treo.
nước tràn ly|rung động|Cảm xúc mới cần không gian để hình thành.|dồn nén|Một cảm xúc chưa được đón nhận có thể quay vào trong.|Thử nói một câu bắt đầu bằng “Mình cảm thấy”.
hai người nâng ly|tương hỗ|Sự đáp lại từ hai phía tạo nền cho lòng tin.|mất cân xứng|Nỗ lực giữ liên lạc có thể đang nghiêng về một phía.|Quan sát ai khởi xướng và ai giữ lời hẹn.
vòng bạn bè|chia vui|Niềm vui được chia sẻ có thể làm sâu thêm tình thân.|lạc lõng|Ở giữa đám đông vẫn có thể thiếu kết nối thật.|Hẹn riêng một người bạn muốn hiểu hơn.
chiếc cốc giữa mây|thờ ơ|Sự chán chường có thể che khuất một lời mời.|đón nhận|Sau thời gian khép kín, sự tò mò có thể trở lại.|Xem lại một đề nghị từng bị gác sang bên.
ba cốc đổ|tiếc nuối|Nỗi buồn về phần đã mất cần được thừa nhận.|chấp nhận|Bạn có thể nhìn thấy điểm tựa còn lại mà vẫn thấy buồn.|Kể tên một nguồn hỗ trợ vẫn ở bên bạn.
cốc hoa|hoài niệm|Ký ức ấm áp gợi lại nhu cầu an toàn.|lý tưởng hóa|Hoài niệm có thể làm mờ lý do từng rời xa.|Đối chiếu ký ức đẹp với cách mọi việc diễn ra hôm nay.
bảy ảo ảnh|nhiều lựa chọn|Trí tưởng tượng phong phú có thể khiến việc chọn khó hơn.|chắt lọc|Một giới hạn thực tế giúp loại bớt viễn cảnh xa vời.|Thu hẹp danh sách còn hai khả năng kiểm chứng được.
người lên núi|rời đi|Một điều từng đủ đầy có thể đã mất ý nghĩa.|do dự|Sợ khoảng trống phía trước có thể giữ chân bạn.|Xác định điều kiện để việc ở lại đáng công.
chín cốc vàng|mãn nguyện|Niềm vui cá nhân xứng đáng có chỗ trong lựa chọn.|hụt hẫng|Đạt điều mong đợi chưa chắc đáp ứng nhu cầu sâu hơn.|Hỏi mình sẽ còn muốn điều ấy nếu chẳng ai biết.
cầu vồng|hòa thuận|Viễn cảnh chung có thể giúp gắn kết những người thân.|bất hòa|Hình ảnh hạnh phúc lý tưởng dễ che đi khác biệt trong nhà.|Để từng người tự mô tả một ngày bình yên.
cá trong ly|tò mò|Một tín hiệu nhỏ có thể khơi dậy cảm hứng bất ngờ.|ngại ngùng|Sợ bị chê có thể chặn một lời bày tỏ chân thành.|Viết nháp điều muốn nói trước khi gửi.
kỵ sĩ nâng cốc|lãng mạn|Một lời mời chân thành có thể mở đường đối thoại.|mơ mộng|Lời hứa đẹp cần thời gian để kiểm chứng.|Tìm hành động cụ thể đi cùng lời nói.
cốc có nắp|đồng cảm|Lắng nghe kỹ giúp nhận ra sắc thái đằng sau lời nói.|quá tải cảm xúc|Thấm quá sâu nỗi buồn của người khác có thể làm bạn kiệt sức.|Hỏi xem họ cần được nghe hay cần giải pháp.
ngai giữa biển|điềm tĩnh|Cảm xúc mạnh và hành động chừng mực vẫn có thể song hành.|kìm nén|Vẻ ngoài bình thản đôi khi che đi khó chịu chưa được nói.|Chọn lúc cả hai bình tĩnh để nói điều khó.
đồng tiền trên mây|cơ hội|Một nguồn lực nhỏ có thể là hạt giống cho dự án dài hơi.|bỏ lỡ|Cơ hội hấp dẫn có thể thiếu điều kiện triển khai.|Liệt kê chi phí khởi động trước khi cam kết.
vòng vô cực|linh hoạt|Xoay xở nhiều việc đòi hỏi nhịp chuyển hợp lý.|quá tải|Quá nhiều đầu việc khiến cả việc đơn giản trở nên khó giữ đều.|Dời một việc ít cấp bách khỏi lịch hôm nay.
bản vẽ|hợp tác|Kỹ năng bổ sung cho nhau làm tăng chất lượng công việc.|lệch vai|Phân công mơ hồ dễ dẫn tới làm lại.|Chốt người chịu trách nhiệm cho từng đầu việc.
đồng tiền ôm sát|giữ gìn|Nhu cầu ổn định có thể khiến bạn bảo vệ thành quả rất chặt.|nới lỏng|Bớt kiểm soát có thể giải phóng nguồn lực đang để yên.|Phân biệt phần dự phòng với phần có thể sử dụng.
cửa kính màu|thiếu thốn|Khi gặp khó khăn, cảm giác bị bỏ ngoài dễ làm việc xin giúp đỡ khó hơn.|hỗ trợ|Một lối vào nguồn trợ giúp có thể đang dần hiện ra.|Tìm một nơi có thể hỏi về khó khăn cụ thể.
người trao tiền|trao đổi|Cho và nhận gợi câu hỏi về quyền quyết định nguồn lực.|mắc nợ|Sự giúp đỡ kèm điều kiện dễ tạo áp lực đáp trả.|Làm rõ kỳ vọng của hai bên trước khi nhận.
bụi cây kết quả|đánh giá|Khoảng chờ sau nỗ lực là dịp xem lại hiệu quả.|sốt ruột|Mong kết quả nhanh có thể dẫn tới đổi cách quá sớm.|Đặt một mốc đo tiến bộ phù hợp với công sức.
bàn thợ|rèn luyện|Lặp lại có chủ đích giúp tay nghề tiến bộ.|cầu toàn|Chỉnh mãi chi tiết dễ khiến toàn bộ việc bị chậm.|Định nghĩa mức đủ tốt cho lần thử này.
chim ưng|tự chủ|Thành quả riêng mang lại khoảng tự do để lựa chọn.|phụ thuộc|Chi phí duy trì vẻ ngoài thành công có thể thu hẹp tự do.|Nhận diện một khoản công sức chỉ để gây ấn tượng.
gia tộc|di sản|Quyết định hôm nay có thể liên quan đến sự ổn định nhiều thế hệ.|xung đột lợi ích|Kỳ vọng gia đình đôi khi khác với con đường cá nhân.|Làm rõ phần trách nhiệm chung và phần tự quyết.
người ngắm tiền|ham học|Một kỹ năng thực tế đáng được học từ căn bản.|thiếu tập trung|Đọc nhiều mà ít thực hành khiến kiến thức khó bám rễ.|Làm một bài tập nhỏ ngay sau khi học.
ngựa đứng yên|bền bỉ|Nhịp làm việc đều tạo độ tin cậy theo thời gian.|trì trệ|Quy trình quen tay có thể đang ngăn cải tiến.|Thay một bước thủ công lặp lại bằng cách đơn giản hơn.
thỏ bên ngai|chăm sóc|Sự quan tâm có thể thể hiện bằng những tiện nghi thiết thực.|quên mình|Gánh việc chăm sóc quá lâu dễ làm nhu cầu riêng bị lùi lại.|Chia lại một việc nhà thường nhật.
ngai nho|quản trị|Kinh nghiệm quản lý giúp giữ thành quả lâu dài.|chiếm hữu|Đồng nhất giá trị bản thân với tài sản dễ gây áp lực.|Đánh giá thành công bằng cả thời gian được tự do.
kiếm đội vương miện|rõ ràng|Một câu hỏi chính xác có thể cắt qua tranh cãi dài.|mơ hồ|Hai bên có thể dùng cùng từ với ý nghĩa khác nhau.|Thống nhất định nghĩa trước khi tranh luận.
khăn bịt mắt|lưỡng lự|Hai lựa chọn cân sức khiến quyết định bị treo.|bối rối|Thông tin trái chiều có thể khiến việc trì hoãn thêm tốn kém.|Tìm dữ kiện có thể làm bạn đổi ý.
tim xuyên kiếm|tổn thương|Một sự thật khó nghe cần thời gian để tiêu hóa.|hàn gắn|Gọi đúng tên nỗi đau có thể mở đầu quá trình hồi phục.|Viết điều đã làm bạn đau mà không phán xét mình.
người nằm nghỉ|tĩnh dưỡng|Một quãng nghỉ giúp suy nghĩ bớt ồn ào.|bồn chồn|Cơ thể dừng lại nhưng tâm trí có thể vẫn đang chạy.|Tắt thông báo trong một khoảng nghỉ ngắn.
kiếm thu về|tranh thắng|Thắng một cuộc tranh luận có thể làm tổn hại lòng tin.|đình chiến|Hạ giọng có thể mở ra cơ hội sửa chữa.|Hỏi điều cả hai muốn giữ sau bất đồng.
con thuyền|chuyển tiếp|Đi xa nguồn căng thẳng có thể giúp bạn nhìn rõ hơn.|vương vấn|Đổi môi trường chưa chắc giải quyết điều còn vướng.|Ghi ra điều cần nói rõ trước khi chuyển bước.
người mang kiếm|chiến lược|Chọn lọc điều chia sẻ có thể bảo vệ kế hoạch còn non.|minh bạch|Giữ kín quá lâu có thể khiến việc giải thích khó hơn.|Tách quyền riêng tư khỏi thông tin cần báo cho người liên quan.
dây trói|giới hạn|Có giới hạn đến từ cách nhìn chứ chưa hẳn từ hoàn cảnh.|giải phóng|Kiểm tra một niềm tin cũ có thể hé mở lối ra.|Thử xác minh một điều bạn nghĩ mình không thể làm.
người ôm đầu|lo âu|Suy nghĩ lặp lại lúc đêm khuya có thể làm nỗi sợ lớn hơn.|giãi bày|Chia sẻ điều lo lắng có thể giảm cảm giác phải chịu một mình.|Viết nỗi lo kèm một việc có thể xử lý vào ban ngày.
bình minh xa|kiệt quệ|Một cách xoay xở có thể đã đi tới giới hạn.|hồi sức|Sau điểm thấp, việc nhỏ nhất cũng có thể đánh dấu hồi phục.|Giảm yêu cầu hôm nay xuống mức có thể duy trì.
kiếm giữa gió|tìm hiểu|Tò mò và phản biện giúp nhận ra điểm thiếu trong câu chuyện.|đồn đoán|Mẩu tin rời rạc dễ dẫn tới kết luận vội.|Kiểm tra nguồn gốc một thông tin trước khi kể tiếp.
ngựa phi|quyết liệt|Một ý tưởng rõ có thể thúc đẩy hành động nhanh.|hấp tấp|Tốc độ dễ khiến bạn bỏ qua phản hồi quan trọng.|Đọc lại tin nhắn khi đã bớt nóng.
tay mở rộng|phân định|Ranh giới được nói rõ giúp đối thoại thẳng thắn hơn.|khắt khe|Tiêu chuẩn cao có thể khiến lời góp ý trở nên sắc lạnh.|Mô tả hành vi cần đổi thay vì gắn nhãn con người.
ngai bướm|lý trí|Tiêu chí nhất quán giúp đưa ra phán đoán có căn cứ.|áp đặt|Lập luận sắc bén vẫn có thể bỏ sót trải nghiệm của người khác.|Mời một người phản biện giả định của bạn.
gậy nảy mầm|cảm hứng|Một thôi thúc sáng tạo đáng được thử khi còn mới.|chưa sẵn sàng|Ý tưởng có thể cần thời gian ủ trước khi thành hình.|Phác một phiên bản nhỏ trong mười phút.
quả địa cầu|tầm nhìn|Một kế hoạch xa hơn cần bước ra ngoài phạm vi quen thuộc.|e dè|Nỗi sợ mất điều đang có dễ thu hẹp lựa chọn.|Tìm cách khảo sát hướng mới mà vẫn giữ điểm tựa.
tàu ngoài khơi|mở rộng|Nỗ lực ban đầu tạo cơ sở để nhìn xa hơn.|trở ngại|Tiến độ bên ngoài có thể lệch với kế hoạch riêng.|Kiểm tra phần việc đang chờ phản hồi từ người khác.
cổng hoa|ăn mừng|Một cột mốc chung giúp củng cố cảm giác thuộc về.|thiếu ổn định|Niềm vui chung khó trọn khi nền tảng sinh hoạt còn xáo trộn.|Thống nhất một thói quen tạo cảm giác ở nhà.
năm cây gậy|cạnh tranh|Những cách làm khác nhau có thể tạo ma sát hữu ích.|tránh né|Giữ hòa khí bằng im lặng dễ để bất đồng âm ỉ.|Đề nghị mỗi người nêu một điểm chưa đồng ý.
vòng lá chiến thắng|ghi nhận|Phản hồi tích cực giúp bạn nhận ra thế mạnh.|tìm kiếm công nhận|Phụ thuộc vào lời khen dễ làm mục tiêu riêng phai nhạt.|Tự ghi nhận một nỗ lực chưa ai nhìn thấy.
đỉnh đồi|kiên định|Giữ lập trường cần hiểu rõ điều đáng bảo vệ.|đuối sức|Tự bảo vệ trên mọi mặt trận dễ bào mòn năng lượng.|Chọn một ranh giới thật sự cần giữ hôm nay.
gậy bay|tăng tốc|Nhiều chuyển động cùng lúc đòi hỏi phản hồi kịp thời.|tắc nghẽn|Thông tin chậm đến có thể làm lệch cả chuỗi việc.|Xác nhận đầu mối đang chờ trước khi thúc tiến độ.
băng trán|bền chí|Kinh nghiệm vượt khó giúp bạn biết cách đề phòng.|phòng thủ|Cảnh giác từ chuyện cũ có thể cản trở trải nghiệm mới.|So sánh tình huống hiện tại với lần bạn từng bị tổn thương.
bó gậy|gánh nặng|Nhận quá nhiều trách nhiệm dễ che khuất mục đích ban đầu.|san sẻ|Bớt một nghĩa vụ có thể giúp làm tốt phần còn lại.|Đề nghị người khác nhận một phần việc có giới hạn rõ.
sa mạc|khám phá|Sự tò mò có thể dẫn tới một hướng sáng tạo mới.|cả thèm chóng chán|Liên tục khởi động dễ khiến ý tưởng thiếu dịp trưởng thành.|Chọn một ý tưởng để theo đến bản thử đầu tiên.
ngựa chồm|nhiệt huyết|Sức bật ban đầu giúp vượt qua ngại ngần.|nóng vội|Cảm hứng mạnh có thể dẫn đến hứa nhiều hơn khả năng.|Kiểm tra lịch trước khi nhận lời ngay.
mèo đen|tự tin|Sự tự nhiên khi thể hiện mình có thể khích lệ người khác.|so sánh|Mải nhìn sức hút của người khác dễ làm bạn quên nét riêng.|Thử làm điều mình thích mà không đo phản ứng xung quanh.
kỳ nhông|lãnh đạo|Một tầm nhìn rõ có thể quy tụ nhiều người.|độc đoán|Quá tin vào hướng riêng dễ khiến cộng sự ngại góp ý.|Hỏi ý kiến người ít lên tiếng nhất trước khi chốt.`;
export const cards = rows.split("\n").map((line, id) => {
  const [symbol, light, up, shade, down, tip] = line.split("|"),
    s = id < 22 ? 0 : 1 + Math.floor((id - 22) / 14),
    n = s ? (id - 22) % 14 : id;
  const name = s
    ? "Át Hai Ba Bốn Năm Sáu Bảy Tám Chín Mười Tiểu_Đồng Kỵ_Sĩ Hoàng_Hậu Vua"
        .split(" ")
        [n].replace("_", " ") +
      " " +
      suits[s]
    : vi[id];
  const en = s
    ? "Ace Two Three Four Five Six Seven Eight Nine Ten Page Knight Queen King".split(
        " ",
      )[n] +
      " of " +
      ["", "Cups", "Pentacles", "Swords", "Wands"][s]
    : majors[id];
  return {
    id,
    name,
    en,
    s,
    n: s ? n + 1 : n,
    symbol,
    light,
    up,
    shade,
    down,
    tip,
    element: ["", "Nước", "Đất", "Khí", "Lửa"][s],
    image: "/cards/" + id + ".webp",
  };
});
