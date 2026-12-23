import mongoose from "mongoose";
const Schema = mongoose.Schema;
//populate method to retrieve info
//https://mongoosejs.com/docs/populate.html
const LikeSchema = new Schema(
    {   
        user_id: {
            type: String,
            ref: "users",
            required: true,
        },
        regimen_id: {
            type: String,
            ref: "regimens",
            required: true,
        },
        date: {
            type: Date,
            default: Date.now
        }
    }
);

const Like = mongoose.model("Like", LikeSchema);
export default Like;