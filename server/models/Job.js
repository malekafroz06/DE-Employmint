import mongoose from "mongoose";



const jobSchema = new mongoose.Schema({
    title: {type:String,required:true},
    designation: { type: String, default: "" },
    description: {type:String,required:true},
    location: {type:String,required:true},
    product: {
      type: [String],
      default: []
    },
    department: {type:String,required:false,default: ""},
    level:{type:String,required:true},
    noticeperiod:{type:String,required:false,default: "Not specified"},
    salary: {type:Number,required:true},
    sector: {type:String,required:false,default: ""},
      jobcategory: {type:String,required:false,default: "Not specified"},
        jobchannel: {type:String,required:false,default: "Not specified"},
    // Optional candidate requirements: age range (either end may be empty) and gender
    ageMin: { type: Number, default: null },
    ageMax: { type: Number, default: null },
    gender: { type: String, enum: ["Any", "Male", "Female"], default: "Any" },
    date: {type:Number,required:true},
    visible: {type:Boolean, default: true},
    companyId: {type: mongoose.Schema.Types.ObjectId, ref: "Company", required: true},

});

const Job = mongoose.model('Job', jobSchema)

export default Job; 
